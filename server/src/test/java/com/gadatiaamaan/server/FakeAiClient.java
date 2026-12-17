package com.gadatiaamaan.server;

import com.gadatiaamaan.server.ai.AiClient;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Stands in for OpenAI in tests: returns canned answers and records every prompt, so tests can check both
 * how answers are used and what would have been sent.
 */
public class FakeAiClient implements AiClient {

    private final Map<Class<?>, Object> structuredAnswers = new HashMap<>();
    private final List<String> prompts = new ArrayList<>();
    private String textAnswer = "A drafted cover letter.";
    private boolean configured = true;

    @TestConfiguration(proxyBeanMethods = false)
    public static class Config {
        @Bean
        @Primary
        FakeAiClient fakeAiClient() {
            return new FakeAiClient();
        }
    }

    public <T> void answer(Class<T> type, T answer) {
        structuredAnswers.put(type, answer);
    }

    public void answerText(String answer) {
        textAnswer = answer;
    }

    public void setConfigured(boolean configured) {
        this.configured = configured;
    }

    /** Every system and user prompt sent so far, joined. */
    public String allPrompts() {
        return String.join("\n", prompts);
    }

    public void reset() {
        structuredAnswers.clear();
        prompts.clear();
        textAnswer = "A drafted cover letter.";
        configured = true;
    }

    @Override
    public <T> T structured(String systemPrompt, String userPrompt, Class<T> type) {
        record(systemPrompt, userPrompt);
        Object answer = structuredAnswers.get(type);
        if (answer == null) {
            throw new IllegalStateException("No fake answer for " + type.getSimpleName());
        }
        return type.cast(answer);
    }

    @Override
    public String text(String systemPrompt, String userPrompt) {
        record(systemPrompt, userPrompt);
        return textAnswer;
    }

    @Override
    public boolean isConfigured() {
        return configured;
    }

    private void record(String systemPrompt, String userPrompt) {
        if (!configured) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI features are unavailable");
        }
        prompts.add(systemPrompt);
        prompts.add(userPrompt);
    }
}
