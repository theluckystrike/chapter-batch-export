import { describe, expect, it } from 'vitest';
import { buildPlan, chapterSources, DEFAULT_OPTIONS, formatText, outputFolder, pathParts, safeFilename, selectedNumbers, stripInitialFrontmatter } from '../src/core';
describe('source preservation and input limits', () => {
	it('keeps trailing spaces, blank lines and body frontmatter', () => {
		const text = 'Body with a hard break  \n\n---\nbody: text\n---\n';
		expect(stripInitialFrontmatter('---\ntype: scene\n---\n' + text)).toBe(text);
		const plan = buildPlan({ longform: { format: 'scenes', sceneFolder: '/', scenes: ['A'] } }, 'Index.md', { 'A.md': text }, DEFAULT_OPTIONS);
		expect(plan.chapters[0]!.content).toBe('# A\n\n' + text + '\n');
	});
	it('keeps body text when a dot line follows an initial divider', () => {
		// Obsidian closes frontmatter only with a dash line, so it shows this text as the body.
		const text = '---\nThe storm broke.\n...\nShe waited.\n';
		expect(stripInitialFrontmatter(text)).toBe(text);
	});
	it('keeps a BOM when there is no initial frontmatter', () => { expect(stripInitialFrontmatter('\uFEFFBody')).toBe('\uFEFFBody'); });
	it('refuses a YAML cycle', () => {
		const scenes: unknown[] = ['A']; scenes.push(scenes);
		expect(() => chapterSources({ longform: { format: 'scenes', sceneFolder: '/', scenes } }, 'Index.md')).toThrow('YAML cycle');
	});
	it('refuses a tree above 64 levels', () => {
		let scenes: unknown[] = ['Leaf']; for (let n = 0; n < 66; n++) scenes = ['A', scenes];
		expect(() => chapterSources({ longform: { format: 'scenes', sceneFolder: '/', scenes } }, 'Index.md')).toThrow('too deep');
	});
	it('refuses more than 10000 entries', () => {
		expect(() => chapterSources({ longform: { format: 'scenes', sceneFolder: '/', scenes: Array.from({ length: 10001 }, () => 'A') } }, 'Index.md')).toThrow('10000 entries');
	});
});

describe('defensive edge cases', () => {
	it('handles null, undefined, BOM, and Windows paths in pathParts and outputFolder', () => {
		expect(pathParts(null as unknown as string)).toEqual([]);
		expect(pathParts(undefined as unknown as string)).toEqual([]);
		expect(pathParts('\uFEFFBook\\Parts\\Ch1')).toEqual(['Book', 'Parts', 'Ch1']);
		expect(outputFolder('\uFEFFExports\\Drafts')).toBe('Exports/Drafts');
		expect(() => outputFolder(null as unknown as string)).toThrow('visible output folder');
		expect(() => outputFolder('Exports/CON')).toThrow('visible output folder');
		expect(() => outputFolder('NUL.txt')).toThrow('visible output folder');
	});

	it('handles non-string, CRLF, and standalone CR in stripInitialFrontmatter and buildPlan', () => {
		expect(stripInitialFrontmatter(null as unknown as string)).toBe('');
		expect(stripInitialFrontmatter('---\r\ntitle: A\r\n---\r\nLine 1\r\nLine 2')).toBe('Line 1\r\nLine 2');
		expect(stripInitialFrontmatter('---\rtitle: A\r---\rLine 1\rLine 2')).toBe('Line 1\rLine 2');
		const plan = buildPlan(
			{ longform: { format: 'scenes', sceneFolder: '/', scenes: ['A'] } },
			'Book\\Index.md',
			{ 'Book/A.md': '\uFEFF---\r\ntype: scene\r\n---\r\nFirst\r\nSecond\rThird' },
			DEFAULT_OPTIONS,
		);
		expect(plan.chapters[0]!.content).toBe('# A\n\nFirst\nSecond\nThird\n');
		expect(plan.index).toContain('[[Book/Index.md]]');
	});

	it('guards selectedNumbers and formatText against NaN, Infinity, BOM, and non-string inputs', () => {
		expect(selectedNumbers('', Number.NaN)).toEqual([]);
		expect(selectedNumbers(undefined as unknown as string, 3)).toEqual([1, 2, 3]);
		expect(selectedNumbers('\uFEFF1-2', 3)).toEqual([1, 2]);
		expect(() => selectedNumbers('1', Number.NaN)).toThrow('outside this index');
		expect(() => selectedNumbers('1', Number.POSITIVE_INFINITY)).toThrow('outside this index');
		expect(() => selectedNumbers('1', -2)).toThrow('outside this index');
		expect(formatText('{number} {title}', 'Intro', Number.NaN)).toBe('00 Intro');
		expect(formatText('{number} {title}', null as unknown as string, 2)).toBe('02 ');
		expect(() => formatText(null as unknown as string, 'Intro', 1)).toThrow('single line');
	});

	it('sanitizes BOM, non-string, and truncated trailing dots in safeFilename', () => {
		expect(safeFilename(null as unknown as string)).toBe('Chapter');
		expect(safeFilename('\uFEFF\uFEFF   ')).toBe('Chapter');
		expect(safeFilename('\uFEFFIntro')).toBe('Intro');
		const longWithDot = 'a'.repeat(119) + '.suffix';
		expect(safeFilename(longWithDot).endsWith('.')).toBe(false);
	});

	it('handles null sources and partial options in buildPlan', () => {
		const plan = buildPlan(
			{ longform: { format: 'scenes', sceneFolder: '/', scenes: ['A'] } },
			'Index.md',
			null as unknown as Record<string, string>,
			null as unknown as typeof DEFAULT_OPTIONS,
		);
		expect(plan.missing).toEqual(['A.md']);
		expect(plan.chapters[0]!.filename).toBe('01 A.md');
	});
});
