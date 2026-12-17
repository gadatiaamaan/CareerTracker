package com.gadatiaamaan.server.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DatabaseUrlEnvironmentPostProcessorTest {

    private final DatabaseUrlEnvironmentPostProcessor processor = new DatabaseUrlEnvironmentPostProcessor();

    @Test
    void convertsAHostingPlatformUrl() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("DATABASE_URL", "postgresql://app_user:p%40ss:word@dpg-abc.oregon-postgres.render.com:5432/careertracker?sslmode=require");
        processor.postProcessEnvironment(env, null);
        assertThat(env.getProperty("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://dpg-abc.oregon-postgres.render.com:5432/careertracker?sslmode=require");
        assertThat(env.getProperty("spring.datasource.username")).isEqualTo("app_user");
        assertThat(env.getProperty("spring.datasource.password")).isEqualTo("p@ss:word");
    }

    @Test
    void acceptsTheShortSchemeAndNoPort() {
        assertThat(DatabaseUrlEnvironmentPostProcessor.toJdbcProperties("postgres://u:p@db-internal/app"))
                .containsEntry("spring.datasource.url", "jdbc:postgresql://db-internal/app");
    }

    @Test
    void explicitDbUrlWinsAndNothingChangesWithoutDatabaseUrl() {
        MockEnvironment withBoth = new MockEnvironment()
                .withProperty("DATABASE_URL", "postgres://u:p@elsewhere/app")
                .withProperty("DB_URL", "jdbc:postgresql://localhost:5432/careertracker");
        processor.postProcessEnvironment(withBoth, null);
        assertThat(withBoth.getPropertySources().contains(DatabaseUrlEnvironmentPostProcessor.SOURCE_NAME)).isFalse();

        MockEnvironment neither = new MockEnvironment();
        processor.postProcessEnvironment(neither, null);
        assertThat(neither.getPropertySources().contains(DatabaseUrlEnvironmentPostProcessor.SOURCE_NAME)).isFalse();
    }

    @Test
    void rejectsOtherSchemes() {
        assertThatThrownBy(() -> DatabaseUrlEnvironmentPostProcessor.toJdbcProperties("mysql://u:p@h/db"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
