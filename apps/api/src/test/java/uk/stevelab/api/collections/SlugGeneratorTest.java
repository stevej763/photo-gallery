package uk.stevelab.api.collections;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;

import org.junit.jupiter.api.Test;

class SlugGeneratorTest {
    @Test
    void lowercasesAndHyphenatesTheTitle() {
        assertThat(SlugGenerator.fromTitle("Summer in Skye")).isEqualTo("summer-in-skye");
    }

    @Test
    void dropsAccentsAndPunctuation() {
        assertThat(SlugGenerator.fromTitle("  Café Noël — 2026!  ")).isEqualTo("cafe-noel-2026");
        assertThat(SlugGenerator.fromTitle("Anna & Tom's wedding")).isEqualTo("anna-tom-s-wedding");
    }

    @Test
    void fallsBackWhenTheTitleHasNoLettersOrDigits() {
        assertThat(SlugGenerator.fromTitle("!!! ???")).isEqualTo("collection");
        assertThat(SlugGenerator.fromTitle("")).isEqualTo("collection");
        assertThat(SlugGenerator.fromTitle(null)).isEqualTo("collection");
    }

    @Test
    void truncatesLongTitlesWithoutATrailingHyphen() {
        String slug = SlugGenerator.fromTitle("a".repeat(149) + " bcd");
        assertThat(slug).hasSizeLessThanOrEqualTo(SlugGenerator.MAX_BASE_LENGTH).doesNotEndWith("-").isEqualTo("a".repeat(149));
    }

    @Test
    void keepsTheBaseWhenItIsFree() {
        assertThat(SlugGenerator.firstFree("skye", Set.of())).isEqualTo("skye");
        assertThat(SlugGenerator.firstFree("skye", Set.of("skye-2"))).isEqualTo("skye");
    }

    @Test
    void appendsTheFirstFreeNumber() {
        assertThat(SlugGenerator.firstFree("skye", Set.of("skye"))).isEqualTo("skye-2");
        assertThat(SlugGenerator.firstFree("skye", Set.of("skye", "skye-2", "skye-3"))).isEqualTo("skye-4");
        assertThat(SlugGenerator.firstFree("skye", Set.of("skye", "skye-3"))).isEqualTo("skye-2");
    }
}
