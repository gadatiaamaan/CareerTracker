package com.gadatiaamaan.server.ai;

/**
 * The single entry point for calls to the language model. Services depend on this interface rather than
 * on Spring AI directly, which keeps prompts in the services and lets tests substitute a fake.
 *
 * <p>Implementations throw {@code ResponseStatusException} with 503 when AI is not configured and
 * 502 when the model call fails, so callers never need their own error handling.
 */
public interface AiClient {

    /** Sends the prompts and maps the model's JSON reply onto {@code type}. */
    <T> T structured(String systemPrompt, String userPrompt, Class<T> type);

    /** Sends the prompts and returns the model's reply as plain text. */
    String text(String systemPrompt, String userPrompt);

    /** Whether an API key is configured. */
    boolean isConfigured();
}
