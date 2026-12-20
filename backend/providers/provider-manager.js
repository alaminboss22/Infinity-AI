const adapters={openai:require("./openai"),gemini:require("./gemini"),claude:require("./claude"),deepseek:require("./deepseek")};
async function generate(name,message){const adapter=adapters[name];if(!adapter)throw new Error("Unknown provider: "+name);return adapter.generate(message)}module.exports={generate};
