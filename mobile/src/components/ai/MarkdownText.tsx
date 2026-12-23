import React from 'react';
import {readableMath} from './readableMath';
import {View, Text, ScrollView, StyleSheet} from 'react-native';
import {useThemeColors} from '@/stores/themeStore';
import {RADIUS, SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';

interface MarkdownTextProps {
  content: string;
  isUser?: boolean;
}

function renderInlineSegments(
  text: string,
  textColor: string,
  codeBg: string,
  codeColor: string,
) {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((tok, idx) => {
    if (!tok) return null;
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length >= 2) {
      return (
        <Text
          key={idx}
          style={[
            styles.inlineCode,
            {backgroundColor: codeBg, color: codeColor},
          ]}>
          {tok.slice(1, -1)}
        </Text>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length >= 4) {
      return (
        <Text key={idx} style={[styles.bold, {color: textColor}]}>
          {tok.slice(2, -2)}
        </Text>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length >= 3) {
      return (
        <Text key={idx} style={[styles.italic, {color: textColor}]}>
          {tok.slice(1, -1)}
        </Text>
      );
    }
    return <Text key={idx}>{tok}</Text>;
  });
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.includes('|', 1);
}

function isTableSeparator(line: string): boolean {
  const cleaned = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const parts = cleaned.split('|');
  return (
    parts.length > 0 &&
    parts.every(cell => /^\s*:?-{2,}:?\s*$/.test(cell))
  );
}

function parseTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map(c => c.trim());
}

export function MarkdownText({content, isUser = false}: MarkdownTextProps) {
  const colors = useThemeColors();
  const baseColor = isUser ? '#FFFFFF' : colors.TEXT_PRIMARY;
  const mutedColor = isUser ? '#E2E8F0' : colors.TEXT_SECONDARY;
  const codeBg = isUser ? 'rgba(255,255,255,0.16)' : colors.BG_DEEP;
  const codeColor = isUser ? '#FFFFFF' : colors.PRIMARY_LIGHT;

  const blocks = (content || '').split(/(```[\s\S]*?```)/g);

  return (
    <View style={styles.root}>
      {blocks.map((block, bIdx) => {
        if (!block) return null;
        if (block.startsWith('```') && block.endsWith('```')) {
          const langMatch = block.slice(3, -3).match(/^([a-zA-Z0-9_-]+)\n([\s\S]*)$/);
          const lang = langMatch ? langMatch[1] : '';
          const inner = (langMatch ? langMatch[2] : block.slice(3, -3)).trim();
          return (
            <View
              key={bIdx}
              style={[
                styles.codeBlock,
                {
                  backgroundColor: colors.BG_DEEP,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              {lang ? (
                <Text style={[styles.codeLang, {color: colors.TEXT_MUTED}]}>
                  {lang}
                </Text>
              ) : null}
              <Text style={[styles.codeBlockText, {color: colors.PRIMARY_LIGHT}]}>
                {inner}
              </Text>
            </View>
          );
        }

        const lines = (isUser ? block : readableMath(block)).split('\n');
        const renderedLines: React.ReactNode[] = [];
        let i = 0;

        while (i < lines.length) {
          const rawLine = lines[i];
          const line = rawLine.trimEnd();

          // Detect GFM Markdown table block (header + separator + data rows)
          if (
            isTableRow(line) &&
            i + 1 < lines.length &&
            isTableSeparator(lines[i + 1])
          ) {
            const headers = parseTableCells(line);
            const rows: string[][] = [];
            let j = i + 2;
            while (j < lines.length && isTableRow(lines[j])) {
              rows.push(parseTableCells(lines[j]));
              j++;
            }
            const colWidth = headers.length <= 2 ? 140 : 124;

            renderedLines.push(
              <ScrollView
                key={`tbl-${i}`}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={[
                  styles.tableScroll,
                  {
                    borderColor: colors.BG_BORDER,
                    backgroundColor: colors.BG_ELEVATED,
                  },
                ]}>
                <View>
                  <View
                    style={[
                      styles.tableHeaderRow,
                      {
                        backgroundColor: colors.PRIMARY + '1C',
                        borderBottomColor: colors.BG_BORDER,
                      },
                    ]}>
                    {headers.map((h, hIdx) => (
                      <View
                        key={hIdx}
                        style={[
                          styles.tableCell,
                          {width: hIdx === 0 ? Math.min(colWidth, 108) : colWidth},
                        ]}>
                        <Text
                          style={[
                            styles.tableHeaderText,
                            {color: colors.TEXT_PRIMARY},
                          ]}>
                          {renderInlineSegments(h, baseColor, codeBg, codeColor)}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {rows.map((row, rIdx) => (
                    <View
                      key={rIdx}
                      style={[
                        styles.tableDataRow,
                        {
                          borderBottomColor: colors.BG_BORDER,
                          backgroundColor:
                            rIdx % 2 === 1
                              ? colors.BG_SURFACE + 'AA'
                              : 'transparent',
                        },
                        rIdx === rows.length - 1 && {borderBottomWidth: 0},
                      ]}>
                      {headers.map((_, cIdx) => (
                        <View
                          key={cIdx}
                          style={[
                            styles.tableCell,
                            {
                              width:
                                cIdx === 0
                                  ? Math.min(colWidth, 108)
                                  : colWidth,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.tableCellText,
                              {color: colors.TEXT_PRIMARY},
                            ]}>
                            {renderInlineSegments(
                              row[cIdx] ?? '',
                              baseColor,
                              codeBg,
                              codeColor,
                            )}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>,
            );

            i = j;
            continue;
          }

          if (!line.trim()) {
            renderedLines.push(<View key={i} style={styles.blankLine} />);
            i++;
            continue;
          }

          // Headings
          const hMatch = line.match(/^(#{1,4})\s+(.*)$/);
          if (hMatch) {
            const level = hMatch[1].length;
            renderedLines.push(
              <Text
                key={i}
                style={[
                  styles.heading,
                  level <= 2 ? styles.h2 : styles.h3,
                  {color: baseColor},
                ]}>
                {renderInlineSegments(hMatch[2], baseColor, codeBg, codeColor)}
              </Text>,
            );
            i++;
            continue;
          }

          // Blockquotes
          if (line.trimStart().startsWith('>')) {
            renderedLines.push(
              <View
                key={i}
                style={[
                  styles.blockquote,
                  {
                    borderLeftColor: isUser ? '#FFFFFF' : colors.PRIMARY,
                    backgroundColor: isUser
                      ? 'rgba(255,255,255,0.12)'
                      : colors.BG_ELEVATED,
                  },
                ]}>
                <Text style={[styles.bodyText, {color: mutedColor}]}>
                  {renderInlineSegments(
                    line.replace(/^\s*>\s?/, ''),
                    baseColor,
                    codeBg,
                    codeColor,
                  )}
                </Text>
              </View>,
            );
            i++;
            continue;
          }

          // Bullet lists
          const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
          if (bulletMatch) {
            renderedLines.push(
              <View key={i} style={styles.listRow}>
                <Text
                  style={[
                    styles.bulletDot,
                    {color: isUser ? '#FFFFFF' : colors.PRIMARY},
                  ]}>
                  •
                </Text>
                <Text
                  style={[
                    styles.bodyText,
                    styles.listText,
                    {color: baseColor},
                  ]}>
                  {renderInlineSegments(
                    bulletMatch[1],
                    baseColor,
                    codeBg,
                    codeColor,
                  )}
                </Text>
              </View>,
            );
            i++;
            continue;
          }

          // Numbered lists
          const numMatch = line.match(/^\s*(\d+\.)\s+(.*)$/);
          if (numMatch) {
            renderedLines.push(
              <View key={i} style={styles.listRow}>
                <Text
                  style={[
                    styles.numPrefix,
                    {color: isUser ? '#FFFFFF' : colors.PRIMARY},
                  ]}>
                  {numMatch[1]}
                </Text>
                <Text
                  style={[
                    styles.bodyText,
                    styles.listText,
                    {color: baseColor},
                  ]}>
                  {renderInlineSegments(
                    numMatch[2],
                    baseColor,
                    codeBg,
                    codeColor,
                  )}
                </Text>
              </View>,
            );
            i++;
            continue;
          }

          // Horizontal divider
          if (/^---+$/.test(line.trim())) {
            renderedLines.push(
              <View
                key={i}
                style={[styles.hr, {backgroundColor: colors.BG_BORDER}]}
              />,
            );
            i++;
            continue;
          }

          // Default paragraph
          renderedLines.push(
            <Text key={i} style={[styles.bodyText, {color: baseColor}]}>
              {renderInlineSegments(line, baseColor, codeBg, codeColor)}
            </Text>,
          );
          i++;
        }

        return (
          <View key={bIdx} style={styles.block}>
            {renderedLines}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {gap: 5},
  block: {gap: 4},
  blankLine: {height: 4},
  bodyText: {
    fontFamily: FONTS.REGULAR,
    fontSize: 14.5,
    lineHeight: 21.5,
  },
  bold: {fontFamily: FONTS.BOLD},
  italic: {fontStyle: 'italic'},
  heading: {fontFamily: FONTS.BOLD, marginTop: 6, marginBottom: 2},
  h2: {fontSize: 16, lineHeight: 22},
  h3: {fontSize: 14.5, lineHeight: 20},
  inlineCode: {
    fontFamily: 'monospace',
    fontSize: 12.5,
    paddingHorizontal: 5,
    borderRadius: 4,
  },
  codeBlock: {
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    padding: SPACING.SM + 2,
    marginVertical: 4,
  },
  codeLang: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  codeBlockText: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 17.5,
  },
  blockquote: {
    borderLeftWidth: 3,
    borderRadius: RADIUS.SM,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginVertical: 3,
  },
  tableScroll: {
    flexGrow: 0,
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    marginVertical: 6,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tableDataRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableCell: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  tableHeaderText: {
    fontFamily: FONTS.BOLD,
    fontSize: 12,
    lineHeight: 17,
  },
  tableCellText: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    lineHeight: 17,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 2,
    marginTop: 2,
  },
  bulletDot: {
    fontFamily: FONTS.BOLD,
    fontSize: 15,
    marginRight: 7,
    lineHeight: 21,
  },
  numPrefix: {
    fontFamily: FONTS.BOLD,
    fontSize: 13.5,
    marginRight: 6,
    lineHeight: 21,
  },
  listText: {flex: 1},
  hr: {height: StyleSheet.hairlineWidth, marginVertical: 7},
});
