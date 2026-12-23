import {describe, it, expect} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import ToolActivity from '../../src/chat/activity/ToolActivity.jsx';
import {percentStep} from '../../src/chat/activity/toolActivity.js';

const RUNNING = {toolCallId: 't1', name: 'ask_experts', arguments: '{"question":"a show"}', status: 'running', startedAt: Date.now(), durationMs: null};
const FINISHED = {...RUNNING, status: 'ok', durationMs: 32600};
const STEPS = ['Choosing experts...', 'TV Expert: Planning searches...'];

const header = () => screen.getByRole('button');
const stepTexts = (container) => [...container.querySelectorAll('.tool-activity-step')].map((step) => step.textContent);

describe('ToolActivity', () => {
    it('renders nothing without tool calls or steps', () => {
        const {container} = render(<ToolActivity toolCalls={undefined} steps={[]}/>);

        expect(container.firstChild).toBeNull();
    });

    it('shows a running call and its steps in one open panel', () => {
        const {container} = render(<ToolActivity toolCalls={[RUNNING]} steps={STEPS} streaming/>);

        expect(container.querySelectorAll('.tool-activity')).toHaveLength(1);
        expect(header().textContent).toBe('Running ask_experts');
        expect(stepTexts(container)).toEqual(STEPS);
        expect(container.querySelector('.tool-activity-steps--nested')).not.toBeNull();
    });

    it('spins only on the newest step while the call runs', () => {
        const {container} = render(<ToolActivity toolCalls={[RUNNING]} steps={STEPS} streaming/>);
        const steps = container.querySelectorAll('.tool-activity-step');

        expect(steps[0].querySelector('.tool-activity-spinner')).toBeNull();
        expect(steps[1].querySelector('.tool-activity-spinner')).not.toBeNull();
    });

    it('folds to the current step once the answer starts', () => {
        const {container} = render(<ToolActivity toolCalls={[RUNNING]} steps={STEPS} streaming answerStarted/>);

        expect(header().getAttribute('aria-expanded')).toBe('false');
        expect(header().textContent).toBe(STEPS[1]);
        expect(stepTexts(container)).toEqual([]);
    });

    it('stays open once the answer starts when the user opened it', () => {
        const {rerender} = render(<ToolActivity toolCalls={[RUNNING]} steps={STEPS} streaming answerStarted/>);

        fireEvent.click(header());
        rerender(<ToolActivity toolCalls={[FINISHED]} steps={STEPS}/>);

        expect(header().getAttribute('aria-expanded')).toBe('true');
    });

    it('sums up a finished call and its steps on one line that opens and closes', () => {
        const {container} = render(<ToolActivity toolCalls={[FINISHED]} steps={STEPS}/>);

        expect(header().textContent).toBe('1 tool call · 2 steps · 32.6s');
        expect(stepTexts(container)).toEqual([]);

        fireEvent.click(header());
        expect(screen.getByText('ask_experts')).toBeDefined();
        expect(stepTexts(container)).toEqual(STEPS);
        expect(container.querySelector('.tool-activity-spinner')).toBeNull();
        expect(container.querySelector(`[id="${header().getAttribute('aria-controls')}"]`)).not.toBeNull();

        fireEvent.click(header());
        expect(stepTexts(container)).toEqual([]);
    });

    it('does not nest the steps under one call when there are several', () => {
        const {container} = render(<ToolActivity toolCalls={[FINISHED, {...FINISHED, toolCallId: 't2'}]} steps={STEPS}/>);

        fireEvent.click(header());
        expect(container.querySelector('.tool-activity-steps')).not.toBeNull();
        expect(container.querySelector('.tool-activity-steps--nested')).toBeNull();
    });

    it('shows only the current step while there is no tool call', () => {
        const {container} = render(<ToolActivity steps={['Reading one.png', 'Reading two.png']} streaming/>);

        expect(header().textContent).toBe('Reading two.png');
        expect(container.querySelector('.tool-activity-spinner')).not.toBeNull();
        expect(screen.queryByText('Reading one.png')).toBeNull();
    });

    it('counts the steps of a finished turn without tool calls', () => {
        const {rerender} = render(<ToolActivity steps={['Only step']}/>);
        expect(header().textContent).toBe('1 step');

        rerender(<ToolActivity steps={STEPS}/>);
        expect(header().textContent).toBe('2 steps');
    });

    it.each([[[RUNNING], false], [[RUNNING], true], [[], false]])('shows a percentage as a progress bar', (toolCalls, answerStarted) => {
        render(<ToolActivity toolCalls={toolCalls} steps={['Generating the image 42%']} streaming answerStarted={answerStarted}/>);

        expect(screen.getAllByRole('progressbar')).toHaveLength(1);
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('42');
    });

    it('reads the label and percentage from a step', () => {
        expect(percentStep('Waiting for the GPU (1 job ahead) 10%')).toEqual({label: 'Waiting for the GPU (1 job ahead)', percent: 10});
        expect(percentStep('Reading attached image')).toBeNull();
        expect(percentStep(undefined)).toBeNull();
    });
});
