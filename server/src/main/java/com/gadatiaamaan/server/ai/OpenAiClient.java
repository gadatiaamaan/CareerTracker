package com.gadatiaamaan.server.ai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.function.Supplier;

/** {@link AiClient} backed by Spring AI's OpenAI chat model ({@code gpt-4o-mini} by default). */
@Component
public class OpenAiClient implements AiClient {

    private static final Logger log = LoggerFactory.getLogger(OpenAiClient.class);
    private static final String UNSET_KEY = "not-set";

    private final ChatClient chatClient;
    private final String apiKey;

    public OpenAiClient(ChatClient.Builder chatClientBuilder,
                        @Value("${spring.ai.openai.api-key:}") String apiKey) {
        this.chatClient = chatClientBuilder.build();
        this.apiKey = apiKey;
    }

    @Override
    public <T> T structured(String systemPrompt, String userPrompt, Class<T> type) {
        return call(() -> chatClient.prompt().system(systemPrompt).user(userPrompt).call().entity(type));
    }

    @Override
    public String text(String systemPrompt, String userPrompt) {
        return call(() -> chatClient.prompt().system(systemPrompt).user(userPrompt).call().content());
    }

    @Override
    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank() && !UNSET_KEY.equals(apiKey);
    }

    private <T> T call(Supplier<T> request) {
        if (!isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "AI features are unavailable: OPENAI_API_KEY is not configured.");
        }
        T result;
        try {
            result = request.get();
        } catch (RuntimeException e) {
            log.warn("AI request failed", e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI service did not respond. Please try again.");
        }
        if (result == null) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI service returned an empty answer. Please try again.");
        }
        return result;
    }
}
