import {describe, expect, it} from 'vitest';
import {MAXIMUM_SEGMENT_CHARACTERS, endsWithSentence, speechSegments} from '../../src/util/speechText.js';

const finished = (text) => speechSegments(text, {isFinal: true});
const streaming = (text) => speechSegments(text, {isFinal: false});

const SAMPLE = [
    '## Plan for *today*',
    '',
    'Dr. Smith paid $3.50 at approx. 5 p.m. for `npm run build`. See [the docs](https://example.com/a_(b)) or https://example.com/x.',
    'Next line continues, e.g. here! Then ![a cat](cat.png) more [[1]](https://example.com) text.',
    '',
    '```js',
    'const hidden = "Never read. This aloud.";',
    '```',
    '',
    '1. Open the **app**.',
    '2. ```bash',
    '   Never this. Nor this.',
    '   ```',
    'A $\\rightarrow$ B <name> here.',
    '2. Press _go_. 5 apples follow',
    '   on a wrapped line',
    '- [x] Done item',
    '> Quoted words. More quoted',
    '',
    '| Name | Score |',
    '|---|:-:|',
    '| Alex | 12 |',
    '',
    'A stray [bracket and `tick stay. Readable words <br> here',
    '',
    'Is 2 * 3 six? Yes: snake_case stays. 日本語です。次の文。 Bye',
].join('\r\n');

describe('speechSegments', () => {
    it('splits finished text into sentences', () => {
        expect(finished('Hello there. How are you? Fine!')).toEqual(['Hello there.', 'How are you?', 'Fine!']);
    });

    it('does not split inside abbreviations, initials or decimals', () => {
        expect(finished('Dr. Smith paid 3.14 dollars, e.g. Today. J. Jones left.')).toEqual([
            'Dr. Smith paid 3.14 dollars, e.g. Today.',
            'J. Jones left.',
        ]);
    });

    it('ends a segment at headings, list items and paragraphs', () => {
        expect(finished('# Title\nIntro:\n- one\n- two\n\n1. Open it\n2. Close it\n\nEnd')).toEqual([
            'Title', 'Intro:', 'one', 'two', '1. Open it', '2. Close it', 'End',
        ]);
    });

    it('joins the wrapped lines of a paragraph', () => {
        expect(finished('This sentence\nis wrapped.')).toEqual(['This sentence is wrapped.']);
    });

    it('reads a table row as its cells', () => {
        expect(finished('| Name | Score |\n|---|:-:|\n| Alex | 12 |')).toEqual(['Name, Score', 'Alex, 12']);
    });

    it('drops fenced code and images, and keeps inline code', () => {
        expect(finished('Run `npm test` now.\n```js\nsecret();\n```\n![a cat](cat.png)\nDone.'))
            .toEqual(['Run npm test now.', 'Done.']);
        expect(finished('```js\nonly();\n```')).toEqual([]);
        expect(finished('```js\nnever closed')).toEqual([]);
    });

    it('drops code that opens on a list item and reads what follows', () => {
        expect(finished('Run this:\n\n1. ```bash\n   ls -la\n   ```\n2. Then check it. It lists files.\n\n- - ```\nx = 1\n```\nThat is all.'))
            .toEqual(['Run this:', '2. Then check it.', 'It lists files.', 'That is all.']);
    });

    it('reads arrows and placeholders as the screen shows them', () => {
        expect(finished('Data flows in $\\rightarrow$ out. Replace <name> with <b>yours</b><!-- no -->.'))
            .toEqual(['Data flows in → out.', 'Replace name with yours.']);
    });

    it('knows when a pause comes after a whole sentence', () => {
        ['Let me look.', '- Is it?', 'See [this](https://a.b).'].forEach((text) => expect(endsWithSentence(text)).toBe(true));
        ['Let me', 'Ask Dr.', 'It costs 3.', '1.', '```\nrun.', 'See [this.', '', 'Run `a.'].forEach((text) => expect(endsWithSentence(text)).toBe(false));
    });

    it('keeps link text and drops addresses and citation numbers', () => {
        expect(finished('See [the docs](https://example.com/a_(b)). Or https://example.com/x. It rained [[1]](https://e.com).'))
            .toEqual(['See the docs.', 'Or.', 'It rained.']);
        expect(finished('https://example.com')).toEqual([]);
    });

    it('drops emphasis marks and tags but not the symbols of ordinary text', () => {
        expect(finished('This is **very** _nice_ and ~~old~~<br>text with snake_case and 2 * 3.'))
            .toEqual(['This is very nice and old text with snake_case and 2 * 3.']);
    });

    it('skips anything without a letter or a digit', () => {
        expect(finished('One.\n\n---\n\n...\n\nTwo.')).toEqual(['One.', 'Two.']);
        expect(finished('')).toEqual([]);
        expect(finished(null)).toEqual([]);
    });

    it('holds the last sentence back while streaming until more text follows', () => {
        expect(streaming('Hello there.')).toEqual([]);
        expect(streaming('Hello there. How')).toEqual([]);
        expect(streaming('Hello there. How ')).toEqual(['Hello there.']);
        expect(streaming('Hello there.\n\n')).toEqual(['Hello there.']);
    });

    it('holds back an unclosed fence or link while streaming', () => {
        expect(streaming('First one. See [the long ')).toEqual(['First one.']);
        expect(streaming('First one.\n\n```js\nSecret code. More code. ')).toEqual(['First one.']);
    });

    it('splits a very long sentence at a comma or a space', () => {
        const segments = finished(`${'some words, and '.repeat(200)}end.`);

        expect(segments.length).toBeGreaterThan(1);
        segments.forEach((segment) => expect(segment.length).toBeLessThanOrEqual(MAXIMUM_SEGMENT_CHARACTERS));
        expect(segments[0].endsWith(',')).toBe(true);
        finished('x'.repeat(2500)).forEach((segment) => expect(segment.length).toBeLessThanOrEqual(MAXIMUM_SEGMENT_CHARACTERS));
    });

    it.each([
        ['nested brackets', '['.repeat(40000) + 'x' + ']'.repeat(40000)],
        ['open brackets', '['.repeat(80000)],
        ['open links', '[a]('.repeat(20000)],
        ['open comments', '<!--'.repeat(20000)],
        ['an address and dots', `https://a.b/${'.'.repeat(80000)}a`],
        ['commas', `${','.repeat(80000)}a`],
        ['initials', 'A. '.repeat(27000)],
        ['one long word', `${'a'.repeat(80000)} `],
        ['cells', '| '.repeat(40000)],
        ['quotes', '>'.repeat(80000)],
        ['backticks', '` `` '.repeat(16000)],
    ])('reads %s without stalling or failing', (_, text) => {
        const startedAt = performance.now();
        finished(text);
        streaming(text);
        expect(performance.now() - startedAt).toBeLessThan(1500);
    });

    it('never changes a segment it has already returned, one character at a time', () => {
        const finalSegments = finished(SAMPLE);

        for (let length = 0; length <= SAMPLE.length; length += 1) {
            const segments = streaming(SAMPLE.slice(0, length));
            expect(segments).toEqual(finalSegments.slice(0, segments.length));
        }

        expect(finished(SAMPLE.replace(/\r\n/g, '\n'))).toEqual(finalSegments);
    });

    it('never changes a returned segment for arbitrary mixes of markup', () => {
        const pieces = ['Word', 'word', ' ', ' ', '. ', '.', '\n', '\n\n', '**', '*', '_', '`', '```', '```\n', '[', ']', '(', ')', '](', '!', '? ', '- ', '1. ', '- ```', '$\\rightarrow$', '<name> ',
            '# ', '| ', '> ', 'https://a.b/C', '<', '>', '<b>', '5', ', ', '\\', '~~', 'Dr. ', '"', ':', '。', 'é'];
        let seed = 7;
        const next = () => {
            seed = (seed * 1103515245 + 12345) % 2147483648;
            return seed / 2147483648;
        };

        for (let round = 0; round < 1500; round += 1) {
            const text = Array.from({length: 25}, () => pieces[Math.floor(next() * pieces.length)]).join('');
            const finalSegments = finished(text);

            for (let length = 0; length <= text.length; length += 1) {
                const segments = streaming(text.slice(0, length));

                if (segments.some((segment, index) => segment !== finalSegments[index])) {
                    throw new Error(JSON.stringify({text, prefix: text.slice(0, length), segments, finalSegments}));
                }
            }
        }
    });
});
