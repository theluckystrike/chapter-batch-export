import { PluginSettingTab, type SettingDefinitionItem, type Setting } from 'obsidian';
import { sponsorsSettingItems, proNoticeKind, renderProValueCard } from './license/github-obsidian';
import { DEFAULT_OPTIONS, type ExportOptions } from './core';
import { PRO_UI } from './pro';
import type ChapterBatchExportPlugin from './main';
import { helloSettingItems } from './hello/settings';
export interface Preset extends ExportOptions { name: string }
export interface ChapterBatchExportSettings { outputFolder: string; presets: Preset[] }
export const DEFAULT_SETTINGS: ChapterBatchExportSettings = { outputFolder: DEFAULT_OPTIONS.folder, presets: [] };
export function normalizeSettings(saved: Partial<ChapterBatchExportSettings> | null | undefined): ChapterBatchExportSettings {
	const data = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
	return { outputFolder: typeof data.outputFolder === 'string' ? data.outputFolder.replace(/^\uFEFF/, '') : DEFAULT_OPTIONS.folder,
		presets: Array.isArray(data.presets) ? data.presets.filter((p) => p && typeof p === 'object' && ['name', 'folder', 'range', 'heading', 'filename'].every((key) => typeof p[key as keyof Preset] === 'string') && p.name.trim().length > 0).slice(0, 50).map((p) => ({ name: p.name.trim(), folder: p.folder, range: p.range, heading: p.heading, filename: p.filename })) : [] };
}
export class ChapterBatchExportSettingTab extends PluginSettingTab {
	plugin: ChapterBatchExportPlugin;
	constructor(app: ConstructorParameters<typeof PluginSettingTab>[0], plugin: ChapterBatchExportPlugin) { super(app, plugin); this.plugin = plugin; }
	getSettingDefinitions(): SettingDefinitionItem[] {
		// The product rows, then the "More from NoteMods" card (packages/hello).
		return [...this.productSettingDefinitions(), ...helloSettingItems()];
	}

	productSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{ name: 'Output folder', desc: 'Default name for a new folder in the vault. Its parent folder must exist.', control: { type: 'text', key: 'outputFolder', defaultValue: DEFAULT_OPTIONS.folder } },
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: 'chapter-batch-export',
						surface: 'settings',
						detail: PRO_UI.proSummary,
						proFeatures: [
							'Save and reuse up to 50 named chapter export presets',
							'Export specific chapter ranges instead of the full manuscript',
							'Customize output heading and filename format templates per preset',
						],
					});
				},
			},
			...(this.plugin.pro ? sponsorsSettingItems(this.plugin.pro, PRO_UI) : []),
		];
	}
}
