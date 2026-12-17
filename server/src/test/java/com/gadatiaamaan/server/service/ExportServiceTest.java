package com.gadatiaamaan.server.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ExportServiceTest {

    @Test
    void escapesCsvAndNeutralizesFormulas() {
        assertThat(ExportService.escape(null)).isEmpty();
        assertThat(ExportService.escape("plain")).isEqualTo("plain");
        assertThat(ExportService.escape("a,b")).isEqualTo("\"a,b\"");
        assertThat(ExportService.escape("say \"hi\"")).isEqualTo("\"say \"\"hi\"\"\"");
        assertThat(ExportService.escape("line\nbreak")).isEqualTo("\"line\nbreak\"");
        assertThat(ExportService.escape("=SUM(A1)")).isEqualTo("'=SUM(A1)");
        assertThat(ExportService.escape("+1")).isEqualTo("'+1");
        assertThat(ExportService.escape("@cmd")).isEqualTo("'@cmd");
    }
}
