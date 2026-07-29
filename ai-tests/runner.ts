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

// Monkey patch the chat.completions.create to fix response_format for LM Studio
const originalCreate = openaiClient.chat.completions.create.bind(openaiClient.chat.completions);
(openaiClient.chat.completions as any).create = async function(body: any, options: any) {
    if (body.response_format) {
        delete body.response_format;
    }
    if (Array.isArray(body.messages) && body.messages.length > 0) {
        if (body.messages[0].content && typeof body.messages[0].content === 'string' && !body.messages[0].content.includes("JSON")) {
            body.messages[0].content += "\n\nYOU MUST OUTPUT ONLY VALID JSON. Do not include markdown formatting like ```json.";
        }
    }
    return originalCreate(body, options);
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
    console.log(`Navigating to ${gameUrl}...`);
    
    const page = stagehand.context ? stagehand.context.pages()[0] : (stagehand as any).page;
    if (page && page.goto) {
        await page.goto(gameUrl);
    } else {
        console.log("Could not find standard page.goto, relying on act() to navigate if possible");
    }

    console.log("Executing actions via Stagehand loop...");
    
    let allSteps: any[] = [];
    let loopError: any = null;
    let completed = false;
    
    try {
        for (let i = 0; i < 15; i++) {
            console.log(`--- Step ${i + 1} ---`);
            const actResult = await (stagehand as any).act(`You are an automated game tester. Navigate to ${gameUrl} and follow these instructions carefully:\n${specContent}\n\nReview the current screen and determine the NEXT logical step to fulfill the instructions. Perform exactly ONE action. If there is a login or 'enter game' screen, click it to enter. If in the lobby, look for a 'Raid' or 'Combat' button and click it. If an enemy is present, look for an 'Attack' button and click it. \n\nIf the enemy is defeated and the final instruction is fulfilled, do not perform any action and return success.`);
            
            console.log(`Step ${i + 1} Action:`, actResult.actionDescription || (actResult.actions && actResult.actions[0] ? actResult.actions[0].description : "None"));
            
            if (actResult.actions && actResult.actions.length > 0) {
                allSteps.push(...actResult.actions);
            } else {
                allSteps.push({ description: actResult.actionDescription || "Checked screen, no action needed." });
            }
            
            // Check for completion criteria manually
            const pageText = await page.evaluate(() => document.body.innerText);
            
            // Wait until the "Next Room" button appears, which means an enemy was defeated.
            if (pageText.toLowerCase().includes("next room")) {
                console.log("Completion condition met: Enemy is defeated or room is clear.");
                completed = true;
                break;
            }
            
            // Artificial delay to allow for animations/state changes
            await new Promise(r => setTimeout(r, 1000));
        }
    } catch (e) {
        console.error("Failed during agent loop:", e);
        loopError = e;
    }

    console.log("Gathering usability feedback...");
    let feedback = "";
    try {
         const schema = z.object({
             functionalEvaluation: z.string().describe("Evaluate the ability to perform the actions described in the spec. Were they easy, clear, or did they fail? Do not comment on visual design or aesthetics."),
             stepsTaken: z.array(z.string()).describe("List the steps taken during the test based on the execution context."),
             challengesAndMistakes: z.array(z.string()).describe("List any challenges or mistakes the AI made while attempting to perform the actions in the spec.")
         });

         const agentSteps = JSON.stringify(allSteps.map(a => a.description || a.actionDescription || JSON.stringify(a)));
         const agentStatus = loopError ? `Failed with error: ${loopError.toString()}` : `Completed with success flag: ${completed}`;

         const observation: any = await (stagehand as any).extract(
             `Analyze the test execution for functionality. DO NOT comment on any design or visual details.
             
             Execution Status: ${agentStatus}
             Steps captured by Agent: ${agentSteps}
             
             What is your functional usability feedback? Were the actions in the spec achievable? Did the AI struggle or make mistakes? List the steps taken.`,
             schema
         );
         
         feedback = `# Test Execution Report

## Functional Evaluation
${observation.functionalEvaluation}

## Steps Taken
${(observation.stepsTaken || []).map((step: string) => `- ${step}`).join("\n")}

## Challenges & Mistakes
${(observation.challengesAndMistakes || []).length > 0 ? (observation.challengesAndMistakes || []).map((challenge: string) => `- ${challenge}`).join("\n") : "None reported."}
`;
         console.log("Feedback gathered!");
    } catch (e) {
        console.error("Failed to gather feedback:", e);
        feedback = `# Error\nFailed to gather feedback: ${e}`;
    }

    const reportPath = path.join(__dirname, "reports", `report-${Date.now()}.md`);
    fs.writeFileSync(reportPath, feedback);
    console.log(`Report written to ${reportPath}`);

    await stagehand.close();
}

run().catch(console.error);
