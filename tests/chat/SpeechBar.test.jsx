import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import SpeechBar from '../../src/chat/SpeechBar.jsx';
import {SpeechPreferencesContext} from '../../src/context/SpeechPreferencesContext.jsx';

const player = (overrides = {}) => ({
    activeKey: 'a1', paused: false, blocked: false, pause: vi.fn(), resume: vi.fn(), stop: vi.fn(), ...overrides,
});

afterEach(cleanup);

describe('SpeechBar', () => {
    it('is hidden while nothing is spoken and while playback is blocked', () => {
        const {container, rerender} = render(<SpeechBar player={player({activeKey: null})}/>);
        expect(container.firstChild).toBeNull();

        rerender(<SpeechBar player={player({blocked: true})}/>);
        expect(container.firstChild).toBeNull();
    });

    it('pauses, resumes and stops', () => {
        const playing = player();
        const {rerender} = render(<SpeechBar player={playing}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Pause reading'}));
        expect(playing.pause).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', {name: 'Stop reading aloud'}));
        expect(playing.stop).toHaveBeenCalledOnce();

        const paused = player({paused: true});
        rerender(<SpeechBar player={paused}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Resume reading'}));
        expect(paused.resume).toHaveBeenCalledOnce();
    });

    it('changes the saved speed', () => {
        const setSpeed = vi.fn();
        render(
            <SpeechPreferencesContext.Provider value={{autoSpeak: false, speed: 0.9, setAutoSpeak: vi.fn(), setSpeed}}>
                <SpeechBar player={player()}/>
            </SpeechPreferencesContext.Provider>
        );
        fireEvent.change(screen.getByRole('slider', {name: 'Speech speed'}), {target: {value: '1.05'}});
        expect(setSpeed).toHaveBeenCalledWith(1.05);
    });

    it('does not take the focus', () => {
        render(<SpeechBar player={player()}/>);
        expect(document.activeElement).toBe(document.body);
    });
});
