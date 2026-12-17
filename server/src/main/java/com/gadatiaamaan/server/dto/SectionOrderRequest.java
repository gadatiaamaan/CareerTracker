package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.NotNull;

import java.util.List;

/** Every entry id in one section, in the new order. */
public record SectionOrderRequest(@NotNull List<@NotNull Long> ids) {
}
