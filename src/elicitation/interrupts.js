export const INTERRUPT_META_KEY = 'solesonic/interrupt';

export function interruptOf(elicitation) {
    const interrupt = elicitation?._meta?.[INTERRUPT_META_KEY];
    return interrupt && interrupt.kind === 'approval' && interrupt.proposal ? interrupt : null;
}

export function choiceInterruptOf(elicitation) {
    const interrupt = elicitation?._meta?.[INTERRUPT_META_KEY];
    const options = interrupt?.options?.choice;
    return interrupt && interrupt.kind === 'choice' && Array.isArray(options) && options.length ? interrupt : null;
}
