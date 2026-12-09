// Computed figures for lesson prose: `{{num:<id>}}` in a lesson is replaced by NUMBERS[id] at
// compile time, so a figure that appears in many lessons can never drift. The registry is empty in
// WP0: content WPs register figures here, each derived from the exact fractions in the math and
// chart modules and rounded once at the end (architecture.md §5.1).

/** id -> the exact text a `{{num:id}}` token renders. */
export const NUMBERS: Readonly<Record<string, string>> = {};
