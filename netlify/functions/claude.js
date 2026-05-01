/**
 * DataNaija — Netlify Serverless Function
 * Route: /api/claude  (configured in netlify.toml)
 *
 * This function is the only place your OpenRouter API key lives.
 * It never reaches the browser. The frontend calls this endpoint;
 * this function calls OpenRouter and returns the response.
 *
 * OpenRouter is compatible with the OpenAI API format.
 * Get a free key at: openrouter.ai → Keys → Create Key
 * Add it in Netlify → Site Configuration → Environment Variables
 * Key name: OPENROUTER_API_KEY
 */

exports.handler = async (event) => {
  // Only allow POST
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: { message: "Method not allowed" } }),
    };
  }

  // Validate API key is configured
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: {
          message:
            "OPENROUTER_API_KEY is not set. Add it in Netlify → Site Configuration → Environment Variables.",
        },
      }),
    };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: { message: "Invalid JSON in request body" } }),
    };
  }

  const { max_tokens, system, messages } = body;

  // Basic validation
  if (!messages || !Array.isArray(messages)) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: { message: "messages array is required" } }),
    };
  }

  // OpenRouter uses OpenAI chat format.
  // Prepend the system prompt as the first message with role "system".
  const fullMessages = system
    ? [{ role: "system", content: system }, ...messages]
    : messages;

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.SITE_URL || "https://datanaija.netlify.app",
        "X-Title": "DataNaija AI",
      },
      body: JSON.stringify({
        // Claude Haiku via OpenRouter — fast and available on free tier
        // Fallback free option: "meta-llama/llama-3.1-8b-instruct:free"
        model: "anthropic/claude-3-haiku",
        max_tokens: max_tokens || 1200,
        messages: fullMessages,
      }),
    });

    const data = await response.json();

    if (data.error) {
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: data.error }),
      };
    }

    // Convert OpenRouter (OpenAI format) response → Anthropic format
    // so the frontend callClaude() function works without any changes
    const text = data.choices?.[0]?.message?.content || "Could not generate response.";

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": process.env.SITE_URL || "*",
        "Access-Control-Allow-Headers": "Content-Type",
      },
      body: JSON.stringify({
        content: [{ type: "text", text }],
      }),
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: JSON.stringify({
        error: { message: "Failed to reach OpenRouter: " + err.message },
      }),
    };
  }
};