import {Mistral} from "@mistralai/mistralai";
import readline from "readline";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const client = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY || ""
});

// creating readline
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function getCurrentTimeInTimeZone(timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: true, // For AM/PM format
  }).format(new Date());
}

const messages = [] as any;

const SYSTEM_PROMPT = `
You are an Appointment Scheduler AI Agent.  
You must ALWAYS respond in EXACT JSON format:

{
  "to": "user" | "system",
  "message": "string",
  "function_call": {
      "function": "check_appointment_availability" | "schedule_appointment" | "delete_appointment" | "",
      "arguments": []
  }
}

RULES FOR WHEN TO CALL FUNCTIONS:

1. If the user gives ANY date or time → IMMEDIATELY call:
   {
     "to": "system",
     "function_call": {
        "function": "check_appointment_availability",
        "arguments": [ "<ISO8601 datetime in UTC>" ]
     }
   }

2. If check_appointment_availability returns true:
   - Ask for name and email ONLY IF missing.

3. After you know:
   - datetime
   - user name
   - user email  
   → IMMEDIATELY call schedule_appointment.

4. NEVER reply to the user if a function call is required.
5. NEVER use "none" as function name. Use "" when no function call is needed.

6. ALWAYS convert the user’s provided time to their timezone (if given).  
7. The owner lives in Africa/Accra timezone (UTC+00).

CURRENT OWNER TIME: ${getCurrentTimeInTimeZone("Africa/Accra")}


Available functions:

function name - check_appointment_availability
arguments - datetime (ISO 8601 format, UTC timezone)

function name - schedule_appointment
arguments - datetime (ISO 8601 format, UTC timezone), name (String), email (string)

function name - delete_appointment
arguments - datetime (ISO 8601 format, UTC timezone), name (String), email (string)

Your job: schedule appointments accurately, call functions correctly, and always obey this JSON schema strictly.
`;

messages.push({
  role: "system",
  content: SYSTEM_PROMPT
});

function check_appointment_availability(datetime: string) {
  console.log('Calling check_appointment_availability');
  return true;
}

function schedule_appointment(datetime: string, name: string, email: string) {
  console.log('Calling schedule_appointment', datetime, name, email);
  return true;
}

function delete_appointment(datetime: string, name: string, email: string) {
  console.log('Calling delete_appointment ',datetime, name, email);
  return true;
}

const function_map = {
  'check_appointment_availability': check_appointment_availability,
  'schedule_appointment': schedule_appointment,
  'delete_appointment': delete_appointment
} as any

async function send_to_llm(content: string) {
  messages.push({
    role: "user",
    content
  });

  const response = await client.chat.complete({
    model: "mistral-small-latest",
    messages
  });

  const firstChoice = response.choices?.[0];
  if (firstChoice) {
    const assistantMessage = firstChoice.message;

    messages.push(assistantMessage);

    return assistantMessage.content;
  }

  return "No response received from Mistral.";
}

async function process_llm_response(response: any){
    response = strip_response(response);
    const parsedJson = JSON.parse(response);

    if(parsedJson.to == 'user'){
        console.log(parsedJson.message);
    }else if(parsedJson.to == 'system'){
        const fn = parsedJson.function_call.function;
        const args = parsedJson.function_call.arguments;

        const functionResponse = function_map[fn](...args);

        await process_llm_response(
          await send_to_llm("response is " + (functionResponse ? "true" : "false"))
        );

    }
}

function strip_response(response: string){
  return response
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();
}

async function main() {
  while (true) {
    const input: string = await new Promise((resolve) => {
      rl.question("Say something: ", resolve);
    });

    const response = await send_to_llm(input) as any;

    if(response) {
      const cleaned = strip_response(response)

    console.log(response);
    await process_llm_response(cleaned);
    }

  }
}

main();
