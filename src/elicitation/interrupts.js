export const INTERRUPT_META_KEY = 'solesonic/interrupt';

export function interruptOf(elicitation) {
    const interrupt = elicitation?._meta?.[INTERRUPT_META_KEY];
    return interrupt && interrupt.kind === 'approval' && interrupt.proposal ? interrupt : null;
}

export function confirmationWord(interrupt) {
    const fields = interrupt?.proposal?.fields || {};
    const single = fields.issue || (Array.isArray(fields.issues) && fields.issues.length === 1 ? fields.issues[0] : null);
    return typeof single === 'string' && single ? single : 'CONFIRM';
}

export function choiceInterruptOf(elicitation) {
    const interrupt = elicitation?._meta?.[INTERRUPT_META_KEY];
    const options = interrupt?.options?.choice;
    return interrupt && interrupt.kind === 'choice' && Array.isArray(options) && options.length ? interrupt : null;
}
