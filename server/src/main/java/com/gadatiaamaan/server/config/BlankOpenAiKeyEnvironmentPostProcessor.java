package com.gadatiaamaan.server.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.util.Map;

/**
 * Treats an empty {@code OPENAI_API_KEY} (as in a copied {@code .env.example}, or a hosting platform's blank
 * secret) the same as an unset one. A placeholder default only applies when the variable is missing, and Spring AI
 * refuses to start with an empty key; with this, the app starts and reports AI as unavailable instead.
 */
public class BlankOpenAiKeyEnvironmentPostProcessor implements EnvironmentPostProcessor {

    static final String SOURCE_NAME = "blankOpenAiKey";
    static final String UNSET = "not-set";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String key = environment.getProperty("OPENAI_API_KEY");
        if (key != null && key.isBlank()) {
            environment.getPropertySources().addFirst(new MapPropertySource(SOURCE_NAME,
                    Map.of("spring.ai.openai.api-key", UNSET)));
        }
    }
}
