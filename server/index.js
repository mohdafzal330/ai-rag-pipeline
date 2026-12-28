import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createRag } from "./rag/index.js";

const config = loadConfig();

// There is no login, so only accept connections from this computer.
const server = createApp(createRag(config)).listen(config.port, "127.0.0.1", (error) => {
    if (error) throw error;
    console.log(`API ready on http://localhost:${server.address().port}`);
});
