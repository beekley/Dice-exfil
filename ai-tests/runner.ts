import { Stagehand } from "@browserbasehq/stagehand";
import { OpenAI } from "openai";
import { z } from "zod";
import * as fs from "fs";
import * as path from "path";

// 1. Configure the local LM Studio instance
const openaiClient = new OpenAI({
    apiKey: "lm-studio", 
    baseURL: "http://100.69.226.6:1234/v1"
});

const runTimestamp = Date.now();
function getTPlus() { return ((Date.now() - runTimestamp) / 1000).toFixed(1) + "s"; }

const debugLogPath = path.join(__dirname, "reports", `report-${runTimestamp}-debug.jsonl`);

// Monkey patch the chat.completions.create to fix response_format for LM Studio and log traffic
const originalCreate = openaiClient.chat.completions.create.bind(openaiClient.chat.completions);
(openaiClient.chat.completions as any).create = async function(body: any, options: any) {
    if (body.response_format) {
        delete body.response_format;
    }
    if (Array.isArray(body.messages) && body.messages.length > 0) {
        body.messages[0].content += "\n\nYOU MUST OUTPUT ONLY VALID JSON. Do not include markdown formatting like ```json.";
        body.messages[0].content += "\nCRITICAL: DO NOT output any reasoning or explanations. Output the final JSON immediately.";
    }
    
    fs.appendFileSync(debugLogPath, JSON.stringify({ type: "request", body }) + "\n");
    
    const response = await originalCreate(body, options);
    
    fs.appendFileSync(debugLogPath, JSON.stringify({ type: "response", response }) + "\n");
    
    return response;
};

const MODEL_NAME = process.env.MODEL_NAME || "local-model";

async function run() {
    console.log("Initializing Stagehand...");
    
    let llmClientOptions: any = {};
    
    try {
        const stagehandExports = await import("@browserbasehq/stagehand");
        if ("CustomOpenAIClient" in stagehandExports) {
            llmClientOptions = {
                llmClient: new (stagehandExports as any).CustomOpenAIClient({
                    modelName: MODEL_NAME,
                    client: openaiClient
                })
            };
        } else {
             llmClientOptions = {
                llmProvider: "openai",
                llmModel: MODEL_NAME,
             };
        }
    } catch (e) {
        console.error("Error importing Stagehand exports for LLM config:", e);
    }

    const stagehand = new Stagehand({
        env: "LOCAL",
        logger: () => {}, // Suppress verbose internal logs
        ...llmClientOptions
    });

    await stagehand.init();

    const specPath = path.join(__dirname, "spec.md");
    if (!fs.existsSync(specPath)) {
        console.error("Spec file not found at", specPath);
        process.exit(1);
    }
    const specContent = fs.readFileSync(specPath, "utf-8");
    console.log(`Loaded spec:\n${specContent}\n`);

    const gameUrl = "http://localhost:3000";
    
    let page = stagehand.context ? stagehand.context.pages()[0] : (stagehand as any).page;
    if (page && page.goto) {
        console.log(`Navigating to ${gameUrl}...`);
        await page.goto(gameUrl);
    } else {
        console.log("Could not find standard page.goto, relying on act() to navigate if possible");
    }

    console.log("Executing actions via custom ReAct loop...");
    
    let allStepsTaken: any[] = [];
    let testSuccess = true;
    let actError: any = null;
    
    try {
        // Parse the numbered steps from the spec
        const stepsMatch = specContent.split("Steps:");
        if (stepsMatch.length < 2) {
             throw new Error("Could not find 'Steps:' in the spec.md");
        }
        
        const stepsText = stepsMatch[1].trim();
        const specSteps = stepsText.split("\n")
                               .map(s => s.trim())
                               .filter(s => s.match(/^\d+\./))
                               .map(s => s.replace(/^\d+\.\s*/, ""));

        // Navigate step is usually handled by page.goto, we can skip it if it's the first step, or let the agent verify it
        
        for (let i = 0; i < specSteps.length; i++) {
            const step = specSteps[i];
            console.log(`\n--- Executing Spec Step ${i+1}/${specSteps.length}: ${step} ---`);
            
            let stepComplete = false;
            let attempts = 0;
            const MAX_ATTEMPTS = 5;
            
            while (!stepComplete && attempts < MAX_ATTEMPTS) {
                attempts++;
                console.log(`  [T+${getTPlus()}] Attempt ${attempts}/${MAX_ATTEMPTS}...`);
                
                // 1. Act
                const actResult = await (stagehand as any).act(step);
                if (actResult && actResult.actions) {
                    actResult.actions.forEach((a: any) => {
                        const summary = `[T+${getTPlus()}] ${a.method} on "${a.description}"`;
                        allStepsTaken.push(summary);
                        console.log(`  -> [Action] ${summary}`);
                    });
                } else if (actResult && actResult.actionDescription) {
                    const summary = `[T+${getTPlus()}] ${actResult.actionDescription}`;
                    allStepsTaken.push(summary);
                    console.log(`  -> [Action] ${summary}`);
                } else {
                    const summary = `[T+${getTPlus()}] Performed unknown action`;
                    allStepsTaken.push(summary);
                    console.log(`  -> [Action] ${summary}`);
                }

                // 2. Observe/Extract to check if the step condition is met
                console.log(`  [T+${getTPlus()}] -> [Verify] Checking if step '${step}' is complete...`);
                const verifySchema = z.object({
                    isComplete: z.boolean().describe("Is the current step instruction fully satisfied based on the current screen state?"),
                    reason: z.string().describe("What specifically are you looking for on the screen to verify this step? (e.g. 'Looking for the Encounters button', 'Checking if Enemy HP is 0')")
                });
                
                const verifyResult: any = await (stagehand as any).extract(`Evaluate if the following step is complete based on the current UI state:\nStep: ${step}`, verifySchema);
                
                console.log(`  [T+${getTPlus()}] -> [Verify Result] ${verifyResult.reason}`);
                
                if (verifyResult.isComplete) {
                    stepComplete = true;
                    console.log(`  [T+${getTPlus()}] -> [Success] Step ${i+1} completed!`);
                } else {
                    console.log(`  [T+${getTPlus()}] -> [Retry] Step ${i+1} not complete yet.`);
                }
            }
            
            if (!stepComplete) {
                console.log(`  [T+${getTPlus()}] Failed to complete step ${i+1} after ${MAX_ATTEMPTS} attempts.`);
                allStepsTaken.push(`[T+${getTPlus()}] Failed to complete step ${i+1} after ${MAX_ATTEMPTS} attempts.`);
            }
        }

    } catch (e) {
        console.error("Failed to execute agent actions:", e);
        actError = e;
        testSuccess = false;
    }

    console.log(`\n[T+${getTPlus()}] Gathering usability feedback...`);
    let feedback = "";
    try {
         const schema = z.object({
             functionalEvaluation: z.string().describe("Evaluate the overall functionality. Do not comment on visual design or aesthetics."),
             challengesAndMistakes: z.array(z.string()).describe("List any challenges or mistakes the AI made while attempting to perform the actions in the spec.")
         });

         const actSteps = JSON.stringify(allStepsTaken);
         const actStatus = testSuccess ? "Completed successfully" : `Failed. Error: ${actError || 'Step timeout'}`;

         const observation: any = await (stagehand as any).extract(
             `Analyze the test execution for functionality. DO NOT comment on any design or visual details.
             
             Execution Status: ${actStatus}
             Steps captured by Agent: ${actSteps}
             
             What is your functional usability feedback? Were the actions in the spec achievable? Did the AI struggle or make mistakes?`,
             schema
         );
         
         feedback = `# Test Execution Report

## Functional Evaluation
${observation.functionalEvaluation}

## Steps Taken
${allStepsTaken.map((step: any, idx) => `- ${step}`).join("\n")}

## Challenges & Mistakes
${(observation.challengesAndMistakes || []).length > 0 ? (observation.challengesAndMistakes || []).map((challenge: string) => `- ${challenge}`).join("\n") : "None reported."}
`;
         console.log(`[T+${getTPlus()}] Feedback gathered!`);
    } catch (e) {
        console.error(`[T+${getTPlus()}] Failed to gather feedback:`, e);
        feedback = `# Error\nFailed to gather feedback: ${e}`;
    }

    const reportPath = path.join(__dirname, "reports", `report-${runTimestamp}.md`);
    fs.writeFileSync(reportPath, feedback);
    console.log(`[T+${getTPlus()}] Report written to ${reportPath}`);

    await stagehand.close();
}

run().catch(console.error);
