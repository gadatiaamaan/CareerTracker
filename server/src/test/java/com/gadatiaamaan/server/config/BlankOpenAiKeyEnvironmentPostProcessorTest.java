package com.gadatiaamaan.server.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;

class BlankOpenAiKeyEnvironmentPostProcessorTest {

    private final BlankOpenAiKeyEnvironmentPostProcessor processor = new BlankOpenAiKeyEnvironmentPostProcessor();

    @Test
    void emptyKeyIsTreatedAsUnset() {
        MockEnvironment env = new MockEnvironment().withProperty("OPENAI_API_KEY", "  ");
        processor.postProcessEnvironment(env, null);
        assertThat(env.getProperty("spring.ai.openai.api-key")).isEqualTo("not-set");
    }

    @Test
    void realOrMissingKeyIsLeftAlone() {
        MockEnvironment withKey = new MockEnvironment().withProperty("OPENAI_API_KEY", "sk-real");
        processor.postProcessEnvironment(withKey, null);
        assertThat(withKey.getPropertySources().contains(BlankOpenAiKeyEnvironmentPostProcessor.SOURCE_NAME)).isFalse();

        MockEnvironment missing = new MockEnvironment();
        processor.postProcessEnvironment(missing, null);
        assertThat(missing.getPropertySources().contains(BlankOpenAiKeyEnvironmentPostProcessor.SOURCE_NAME)).isFalse();
    }
}
