function processGrammarFixes(text) {
    const corrections = [
        // Capitalize the first letter of the sentence
        { pattern: /^[a-z]/, correction: (text) => text.charAt(0).toUpperCase() + text.slice(1) },

        // Add a period at the end if missing
        { pattern: /[^\.]$/, correction: (text) => text + '.' },

        // Fix "is attached containing" to "containing is attached"
        { 
            pattern: /is attached containing/i, 
            correction: (text) => text.replace(/is attached containing/i, "containing is attached")
        },

        // Fix capitalization for 'user Activity' → 'user activity'
        { 
            pattern: /\buser Activity\b/g, 
            correction: (text) => text.replace(/\buser Activity\b/g, "user activity")
        },

        // Replace duplicate words (e.g., "has been been")
        {
            pattern: /\b(\w+)\s+\1\b/g,
            correction: (text) => text.replace(/\b(\w+)\s+\1\b/g, '$1')
        },

        // Fix improper "one sell order created"
        {
            pattern: /(\bone\b|\bone sell order\b)\s+created\b/i, 
            correction: (text) => text.replace(/(\bone\b|\bone sell order\b)\s+created\b/i, "$1 has been created")
        },

        // Correct standalone lowercase 'i' → 'I'
        { pattern: /\bi\b/g, correction: (text) => text.replace(/\bi\b/g, 'I') },
    ];

    let correctedText = text;

    corrections.forEach(rule => {
        if (rule.pattern.test(correctedText)) {
            correctedText = rule.correction(correctedText);
        }
    });

    return correctedText;
}

module.exports = { processGrammarFixes };