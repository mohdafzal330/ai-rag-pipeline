import { ANSWER_INSTRUCTIONS, REWRITE_INSTRUCTIONS, buildContext } from "./prompts.js";

// `history` is the earlier conversation: [{ role: "user" | "assistant", content: "..." }]
// `signal` cancels the OpenAI request when the user presses Stop.
export function createGenerator({ openai, model }) {
    // Search can't tell who "he" is in "What did he do there?", so the model first
    // rewrites a follow-up into a full question, such as "What did Afzal do at Amazon?".
    async function rewriteQuestion(question, history, signal) {
        const response = await openai.responses.create(
            {
                model,
                instructions: REWRITE_INSTRUCTIONS,
                input: [...history, { role: "user", content: question }],
            },
            { signal },
        );

        const rewritten = response.output_text.trim();
        return rewritten || question;
    }

    // Yields the answer piece by piece as OpenAI writes it.
    async function* streamAnswer({ question, history, chunks, signal }) {
        const prompt = `Sources:\n\n${buildContext(chunks)}\n\nQuestion: ${question}`;

        const events = await openai.responses.create(
            {
                model,
                instructions: ANSWER_INSTRUCTIONS,
                input: [...history, { role: "user", content: prompt }],
                stream: true,
            },
            { signal },
        );

        for await (const event of events) {
            if (event.type === "response.output_text.delta") {
                yield event.delta; // the next few characters of the answer
            } else if (event.type === "response.failed") {
                throw new Error(event.response.error?.message ?? "Generation failed");
            } else if (event.type === "error") {
                throw new Error(event.message);
            }
        }
    }

    return { rewriteQuestion, streamAnswer };
}
