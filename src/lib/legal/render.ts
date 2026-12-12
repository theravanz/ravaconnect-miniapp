/**
 * Простой рендер юридических документов из Markdown в блоки.
 * Поддерживает заголовки, абзацы, списки, таблицы, **жирный**,
 * `код` и ссылки [текст](url). Без внешних зависимостей.
 */

export type LegalBlock =
	| { type: 'h1' | 'h2' | 'h3'; html: string }
	| { type: 'p'; html: string }
	| { type: 'ul'; items: string[] }
	| { type: 'table'; head: string[]; rows: string[][] };

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function inline(text: string): string {
	let html = escapeHtml(text);
	html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
	html = html.replace(/`(.+?)`/g, '<code>$1</code>');
	html = html.replace(
		/\[([^\]]+)\]\(([^)]+)\)/g,
		'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
	);
	return html;
}

export function renderLegal(md: string): LegalBlock[] {
	const lines = md.split('\n');
	const blocks: LegalBlock[] = [];
	let paragraph: string[] = [];
	let list: string[] = [];

	const flushParagraph = () => {
		if (paragraph.length) {
			blocks.push({ type: 'p', html: inline(paragraph.join(' ')) });
			paragraph = [];
		}
	};
	const flushList = () => {
		if (list.length) {
			blocks.push({ type: 'ul', items: list.map(inline) });
			list = [];
		}
	};
	const flushAll = () => {
		flushParagraph();
		flushList();
	};

	let i = 0;
	while (i < lines.length) {
		const line = lines[i];
		const trimmed = line.trim();

		if (!trimmed) {
			flushAll();
			i++;
			continue;
		}

		if (trimmed.startsWith('|')) {
			flushAll();
			const rows: string[][] = [];
			while (i < lines.length && lines[i].trim().startsWith('|')) {
				const cells = lines[i]
					.trim()
					.replace(/^\|/, '')
					.replace(/\|$/, '')
					.split('|')
					.map((cell) => cell.trim());
				const isSeparator = cells.every((cell) => /^:?-{2,}:?$/.test(cell || '-'));
				if (!isSeparator) rows.push(cells);
				i++;
			}
			if (rows.length) {
				blocks.push({ type: 'table', head: rows[0].map(inline), rows: rows.slice(1).map((r) => r.map(inline)) });
			}
			continue;
		}

		if (trimmed.startsWith('### ')) {
			flushAll();
			blocks.push({ type: 'h3', html: inline(trimmed.slice(4)) });
			i++;
			continue;
		}
		if (trimmed.startsWith('## ')) {
			flushAll();
			blocks.push({ type: 'h2', html: inline(trimmed.slice(3)) });
			i++;
			continue;
		}
		if (trimmed.startsWith('# ')) {
			flushAll();
			blocks.push({ type: 'h1', html: inline(trimmed.slice(2)) });
			i++;
			continue;
		}

		if (trimmed.startsWith('- ')) {
			flushParagraph();
			list.push(trimmed.slice(2));
			i++;
			continue;
		}

		flushList();
		paragraph.push(trimmed);
		i++;
	}
	flushAll();

	return blocks;
}
