package com.gadatiaamaan.server.service.imports;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class MonthDatesTest {

    @ParameterizedTest
    @CsvSource({
            "2021-03, 2021-03-01",
            "2021-03-17, 2021-03-01",
            "03/2021, 2021-03-01",
            "Mar 2021, 2021-03-01",
            "March 2021, 2021-03-01",
            "Sept 2021, 2021-09-01",
            "'Dec, 2019', 2019-12-01",
            "2016, 2016-01-01",
    })
    void parsesCommonResumeFormats(String text, LocalDate expected) {
        assertThat(MonthDates.parse(text)).isEqualTo(expected);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "Present", "soon", "2021-13", "Smarch 2020"})
    void returnsNullForAnythingElse(String text) {
        assertThat(MonthDates.parse(text)).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {"Present", "current", " NOW "})
    void recognizesOngoingRoles(String text) {
        assertThat(MonthDates.meansPresent(text)).isTrue();
    }
}
