---
name: 가격표 생성기
description: A three-station route for turning a Google Sheet into checked, paginated price-card PNGs.
colors:
  ink: "#1B1F24"
  ink-2: "#4A525C"
  ink-3: "#626A74"
  paper: "#FFFFFF"
  rule: "#D9DDE2"
  rule-2: "#E7EAED"
  rule-3: "#C5CBD2"
  route: "#FAFBFC"
  well: "#EEF0F2"
  hover: "#F2F4F6"
  go: "#0B6E4F"
  go-hover: "#085A40"
  go-soft: "#E8F3EE"
  go-ring: "#CDE7DC"
  stop: "#D7263D"
  stop-ink: "#AE1B30"
  stop-soft: "#FDEDEF"
  stop-ring: "#F7CCD2"
  warn: "#F2A900"
  warn-ink: "#7A5200"
  warn-soft: "#FFF6DE"
typography:
  brand:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "20px"
    fontWeight: 800
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    letterSpacing: "-0.01em"
  gate:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  caption:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.5
  sheet-text:
    fontFamily: "Noto Sans JP, Hiragino Sans, Hiragino Kaku Gothic ProN, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.7
  figure:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    fontFeature: "\"tnum\" 1"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "12.5px"
    fontWeight: 400
rounded:
  hair: "2px"
  tag: "3px"
  cell: "4px"
  control: "6px"
  block: "8px"
  overlay: "10px"
  chip: "19px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  panel: "22px"
  gutter: "28px"
components:
  button-primary:
    backgroundColor: "{colors.go}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.go-hover}"
    textColor: "{colors.paper}"
  button-default:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-default-hover:
    backgroundColor: "{colors.hover}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-small:
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "30px"
  button-disabled:
    backgroundColor: "{colors.rule-2}"
    textColor: "{colors.ink-3}"
  segmented-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "6px 4px"
  tab-selected:
    textColor: "{colors.ink}"
    padding: "10px 14px"
  page-item:
    rounded: "{rounded.control}"
    padding: "8px 6px"
  page-item-current:
    backgroundColor: "{colors.go-soft}"
    textColor: "{colors.go}"
  tag:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.tag}"
    padding: "0 6px"
  content-row-selected:
    backgroundColor: "{colors.go-soft}"
    rounded: "{rounded.control}"
    padding: "6px 8px"
  content-row-block:
    backgroundColor: "{colors.stop-soft}"
  gate-block:
    backgroundColor: "{colors.stop-soft}"
    textColor: "{colors.stop-ink}"
    padding: "18px 28px"
  callout-warn:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn-ink}"
    rounded: "{rounded.block}"
    padding: "14px 16px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.block}"
    padding: "11px 16px"
  dialog:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.overlay}"
    width: "min(920px, calc(100vw - 32px))"
  tour-popover:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.overlay}"
    padding: "18px 20px 14px"
    width: "min(360px, calc(100vw - 32px))"
  button-destructive:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.stop-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-destructive-hover:
    backgroundColor: "{colors.stop-soft}"
    textColor: "{colors.stop-ink}"
  select:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "42px"
  select-top:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "34px"
  board-header:
    backgroundColor: "{colors.route}"
    padding: "0 28px"
    height: "56px"
  work-card-tile:
    backgroundColor: "{colors.well}"
    rounded: "{rounded.block}"
  template-card-selected:
    textColor: "{colors.go}"
    rounded: "{rounded.overlay}"
    padding: "2px"
  dialog-medium:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.overlay}"
    width: "min(880px, calc(100vw - 32px))"
  dialog-small:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.overlay}"
    width: "min(600px, calc(100vw - 32px))"
---

# Design System: 가격표 생성기

## Overview

**Creative North Star: "The Monthly Timetable"**

The tool reads like a Japanese railway timetable and route map printed on white paper. The designer runs the same line every month in the same order, so the three steps (「시트 넣기」, 「가격 확인」, 「만들기」) are stations on a route band. Heavy ink track marks the part already travelled and a grey dashed track marks the part still ahead. Each station carries one of four state words, 「지남」, 「여기」, 「막힘」 and 「아직」, so position is read as a word and not only as a colour. Below the band the work sits in ruled columns. Numbers sit in tabular columns, the sticky header of each table is underlined with a 2px ink rule, and a page boundary inside the content list is the same heavy rule labelled 「N페이지」.

Density is that of a working operate-mode tool, not a showcase. The tool uses one typeface (Pretendard Variable) for the whole interface, 15px body text, hairline grey rules between rows and very few surfaces. Colour is a signal system rather than decoration. Green marks what can be pressed and where you are, red marks a block or a deletion you are about to confirm, amber marks a warning, and anything normal stays uncoloured. The only non-white field is the neutral grey preview well, where the real-ratio price card sits like a printed sheet on a table. The 「작업 목록」 board that opens the app repeats that well as one tile per card, so last month's work is found by its first page and not by its name alone.

The generated price card (Japanese copy, LINE Seed JP / Montserrat / Noto Sans JP, blue bands, pink/blue/orange price-class badges, rounded white cards with soft blue shadows) is output, not interface. It belongs to the clinic theme and the PNG. Its look must never leak into the tool chrome, and the tool's tokens must never be pushed into the card.

**Key Characteristics:**
- Steps are stations on a route band, with ink track for travelled, dashed grey track for ahead, and a state word under each station name.
- Ruled timetable surfaces use 1px grey rules between rows and a 2px ink rule under headers and at every page boundary.
- Numbers are tabular (`tnum`). Prices and row numbers in editable columns are right-aligned.
- The signal colours are green (go), red (stop) and amber (warn). Normal state has no colour.
- Pages are flat white, with grey preview wells (the step-3 well and the board's card tiles) and shadows reserved for things that float.
- The board in front of the editor is a notice board of last month's printouts: flat, borderless cards whose 4:5 well tile holds a scaled first page, under a 56px Platform-tinted header with ink tabs and the one green 「새 작업」.

## Colors

The palette is a white sheet with near-black ink, three greys for rules, and three signal families, each split into a strong fill, a readable ink and a soft tint.

### Primary
- **Route Green** (go): the only colour for what can be pressed and where you are. It is used for the primary button fill, the current station's ring dot and its 「여기」 word, the current page number and thumbnail outline, focus outlines, switch-on, checkbox/radio accents, the text caret and the preview item selection outline. Its tint (go-soft) backs the selected content row, the current page item and checked chips. Its pale ring (go-ring) is the focus halo around fields and the current station dot.
- **Deep Route Green** (go-hover): the hover state of the primary button only.

### Secondary
- **Signal Red** (stop): fills that mean "blocked". It is used for the blocked station dot, the block count dot, the gate icon and invalid-field borders.
- **Signal Red Ink** (stop-ink): the readable red for text. It is used for the 「막힘」 word, the gate headline in the blocked state, wrong prices, row error messages, the reason shown under a disabled primary button, and the verb of the destructive confirm button (「지우기」, 「클리닉 지우기」).
- **Blush** (stop-soft) and **Red Ring** (stop-ring): the blocked row tint, the blocked gate band, the halo around a blocked current station, and the destructive button (Red Ring border at rest, Blush fill with a Signal Red border on hover).

### Tertiary
- **Signal Amber** (warn): fills only. It is used for the warning count dot and the over-filled page fill bar. It is never used as text.
- **Amber Ink** (warn-ink): the readable amber for warning text, warning icons and the 「원본」 diff line.
- **Cream** (warn-soft): the warning row tint and the warning callout.

### Neutral
- **Timetable Ink** (ink): body text, the travelled track, the 2px header and page-boundary rules, the selected segment fill, the selected tab underline and the toast.
- **Slate** (ink-2): secondary text, column headers, meta lines, ghost button text and the normal fill-bar value.
- **Pale Slate** (ink-3): tertiary text, 「아직」 station labels, disabled button text, placeholders and the 「일치」 status.
- **Paper** (paper): the page, panels, sticky headers, dialogs and popovers.
- **Hairline** (rule): structural borders between top bar, route band and columns.
- **Faint Rule** (rule-2): row separators inside tables and lists, empty fill-bar tracks and disabled button fill.
- **Control Grey** (rule-3): control borders, the dashed future track, todo station dots and scrollbar thumbs.
- **Platform** (route): the route band, the simulator side panel and the board header of the 「작업 목록」 view, a barely-off-white strip.
- **Preview Well** (well): the neutral grey table under the real-ratio preview, the full-view dialog body, and the 4:5 tile of every board card and template pick card.
- **Hover Grey** (hover): hover fill for default buttons, segments and page items.

### Named Rules
**The Go-Means-Go Rule.** Route Green appears only on something you can press or on where you are now (primary action, current station, current page, focused or checked control, selected row). Two selections are deliberately ink, not green: the selected cell of the segmented control and the selected tab.

**The Normal-Is-Uncoloured Rule.** A row, station or page that is fine gets no colour at all. Red and amber appear only when there is a block or a warning to read, or on the verb of a confirm dialog that is about to delete something, and 「일치」 stays in Pale Slate. The coloured price-class badges inside table and content rows are excepted, because they are output previews taken from the card theme and not UI signals.

**The Fill-Versus-Ink Rule.** Each signal family has a strong fill (stop, warn) for dots, bars, borders and the blocked gate icon, and a separate ink (stop-ink, warn-ink) for text. Status icons otherwise inherit the ink of the text they sit in. Amber fill is never used as a text colour.

**The Red-Ink Verb Rule.** Among action buttons, only the verb that confirms a deletion is red, and only inside its own small dialog: Signal Red Ink text with a Red Ring border on white, filling Blush on hover. Red never fills a button, and the ghost 「지우기」 on a card stays Slate until the dialog opens. (A blocked station's dot and 「막힘」 word, and the stop-ink reason under a disabled primary, are status, not verbs.)

## Typography

**UI Font:** Pretendard Variable (with Pretendard, -apple-system, Apple SD Gothic Neo, Malgun Gothic)
**Sheet Text Font:** Noto Sans JP (with Hiragino Sans), used for the pasted sheet, the Japanese cell values shown in UI rows and Japanese branch names in the board context line, card meta and dialog headings (the `.jp` span). Native `<select>` controls stay in the UI face even when their options are branch names
**Mono Font:** ui-monospace (with SFMono-Regular, Menlo), used only for colour-hex inputs in the theme tab

**Character:** A single neutral Korean grotesque carries every UI role, with hierarchy made by weight (400/600/700/800) and small size steps rather than by a second display face. Japanese sheet content is set in Noto Sans JP so it reads as the source material and not as interface.

### Hierarchy
- **Brand** (800, 20px, -0.01em): the product name at the left of the 64px top bar.
- **Headline** (700, 24px, -0.01em): the step-1 page heading, the only large heading in the tool.
- **Gate** (700, 21px, 1.3, -0.01em): the verdict line of the step-2 gate banner (「막힘 2건」). It turns stop-ink when blocked.
- **Title** (700, 17px, 1.3): station names, side-panel headings, the tour popover heading and the board's template-kind headers. Page numbers in the page list (800, 17px) and 「N페이지」 boundary labels (800, 15px) use the same heavy weight.
- **Body** (400, 15px, 1.5): default text, buttons (600), tabs (600) and work-card names (600).
- **Body Small** (400, 14px): callouts, review table cells, meta lines and content-row inputs.
- **Caption** (400, 13px, 1.55): hints, fine print, station sub-lines, small buttons, card meta lines and the count beside a board tab (600).
- **Label** (600, 12–12.5px): sticky column headers, row numbers and the fill percentage. The 「직접 넘김」 tag is set at 12px/600.
- **Figure**: prices, row numbers and counts use tabular figures (`font-feature-settings: "tnum" 1`) at the weight of their context, 700 for prices.

### Output-card fonts (not UI)
LINE Seed JP 700 (band and item names), Montserrat 700 (prices) and Noto Sans JP 400/500/700 (descriptions, badges, notes) are loaded only for the generated card preview and PNG. Do not use them in the tool chrome.

### Named Rules
**The Timetable Figures Rule.** The numbers the designer compares (price, source price, row number, page number and range, block and warning counts, size, zoom, tour counter) are set in tabular figures. Prices and their source values sit in right-aligned columns.

**The One-Face Rule.** The interface uses one family. Hierarchy comes from weight and a 12.5 / 13 / 14 / 15 / 17 / 21 / 24 step, never from a display face.

## Layout

The app is a full-height grid with three rows: a 64px top bar, an 84px route band, then the working area (`100dvh`, minimum 620px). Desktop gutters are 28px, side panels pad 24px 28px and the content pane pads 22px. The 「작업 목록」 home view drops the route band: the 64px top bar, then a 56px board header and a scrolling board padded 24px 28px 40px.

- **Home (「작업 목록」):** the top bar holds the brand, a 34px clinic select, an edit icon button and a ghost-small 「클리닉 추가」, then a branch select and 「지점 추가」 (4px gaps inside each group), with 「둘러보기」 at the far right. The board header is a Platform-tinted 56px row with the 작업/템플릿 tabs at the left, a one-line context (clinic · branch · count · last modified) in the middle and the primary 「새 작업」 at the right. Cards fill `repeat(auto-fill, minmax(clamp(224px, 16vw, 300px), 1fr))` with a 28px row gap and a 20px column gap; template kinds stack at 36px gaps under their ruled headers. Empty states centre a 520px column 64px from the top.
- **Step 1 (「시트 넣기」):** a paste column on the left and a fact panel on the right at the panel width.
- **Step 2 (「가격 확인」):** a review column (gate banner, meta line, count bar, ruled table) and a 272px simulator column on the Platform tint.
- **Step 3 (「만들기」):** three columns. The page strip is `clamp(200px, 14.6vw, 280px)`, the grey preview well is fluid and the content/theme panel is `clamp(440px, 38vw, 640px)`. The well centres the real-ratio card with a 44px caption row (page counter, size, zoom, hint) beneath it.

**Breakpoints.**
- **≤1180px:** the panel is fixed at 450px, the strip at 210px and the step-2 side column at 260px. The well's hint text is hidden, and the toast moves from the top-bar centre to the bottom-right corner. Board cards fill `minmax(200px, 1fr)`.
- **≤860px:** everything stacks into one column with 16px gutters. The top bar wraps (project name on its own line), the route band scrolls horizontally with smaller station names (15px), keeping the state word and dropping the detail after it, and the page strip becomes a horizontal row of thumbnails. The well takes `min(72vh, 560px)`. The review table drops its header and turns each row into a 3-column grid card, with 「결과」/「원본」 labels prefixed to the price cells. The content list drops its sticky header, and the toast spans the top edge at 16px insets. The home top bar becomes three rows (brand with 둘러보기 at the right, then the clinic select group, then the branch select group); the board header wraps at 8px 16px padding, with the tabs and 「새 작업」 on one row and the context line beneath them; the board pads 16px, cards stay in two columns down to phone width (20px 12px gaps), the kind-header note is hidden, and the 「새 작업」 dialog stacks name over branch with its template cards in two columns.
- **Container query (content pane <480px):** the 4-column content row (row no., name, price class, price) becomes 3 columns, with the price-class badge moved under the name so the name keeps its width.

**Spacing rhythm:** 4 / 8 / 12 / 16 steps inside components, 22px pane padding and 28px gutters. The page list stacks at a 4px gap. Content rows sit at 6px 8px padding with a -8px bleed so their tint aligns with the header rule.

## Elevation & Depth

The tool is flat. Columns are separated by 1px Hairline borders and tonal fields (Platform strip, grey well), not by shadows. Shadows appear only on things that float above the page: the preview sheet on its table, the toast, the dialog, the tour popover and the switch knob. Halos (box-shadow rings with no blur) are a separate language used for focus and current position.

### Shadow Vocabulary
- **Sheet on table** (`box-shadow: 0 10px 28px rgba(20,30,45,.18), 0 2px 6px rgba(20,30,45,.08)`): the preview card in the well, and the scaled first page inside every board card tile and template pick card.
- **Toast** (`box-shadow: 0 8px 24px rgba(20,30,45,.22)`): the transient ink notice.
- **Dialog** (`box-shadow: 0 24px 64px rgba(20,30,45,.28), 0 4px 12px rgba(20,30,45,.12)`): the PNG export and full-view dialogs, over a `rgba(27,31,36,.45)` backdrop.
- **Tour popover** (`box-shadow: 0 18px 48px rgba(20,30,45,.28), 0 2px 8px rgba(20,30,45,.12)`): the guided-tour card.
- **Switch knob** (`box-shadow: 0 1px 2px rgba(0,0,0,.25)`).
- **Halos** (`0 0 0 3px go-ring` on focused fields, `0 0 0 5px go-ring` / `stop-ring` around the current station dot, `0 0 0 3px go` plus a `0 0 0 9999px rgba(27,31,36,.30)` scrim for the tour spotlight).

### Named Rules
**The Only-Floaters-Cast Rule.** A surface casts a shadow only if it floats over the page (preview sheet, toast, dialog, tour). Panels, rows and banners stay flat and are separated by rules or tints.

**The Paper-On-Table Rule.** A card on the board is flat: no border, no shadow, no fill. Only the sheet inside its grey well tile casts the sheet-on-table shadow, so what floats is the printout, never the card.

## Shapes

The form language is ruled and nearly square. Radii are small and graded by size: 2px for thumbnails and fill bars, 3px for tags and price-class badges, 4px for inline cell inputs, 6px for buttons, fields, segmented controls and rows, 8px for callouts, the paste box, the toast and the card well tile, and 10px for dialogs, the tour popover, the spotlight ring and the template pick card's selection border. Only branch chips (19px, a full pill), station dots, count dots and the switch are round.

Lines carry the world. There are three weights:
- **1px rules** (Hairline between regions, Faint Rule between rows).
- **2px ink rules** at the top of fact lists, under sticky table headers, at every 「N페이지」 boundary, above the notes block and under each template-kind header on the board (the same headers inside the 「새 작업」 dialog use a 1px Hairline).
- **4px track** on the route band, dashed Control Grey for ahead with a solid ink overlay drawn left-to-right when travelled (`depart`, 0.9s `cubic-bezier(.16,1,.3,1)`).

Icons are inline SVG strokes (18px default, stroke 1.9, round caps and joins).

## Components

### Buttons
Plain, firm and short. The label carries the meaning and the colour says whether it is the way forward.
- **Shape:** gently squared (6px), 40px tall, 16px side padding, 600 weight, 8px icon gap.
- **Primary:** Route Green fill with white text. Hover shifts to Deep Route Green. It may carry a quieter `<small>` count (500, 13px, 0.85 opacity), for example 「PNG 저장 IG 3 · LINE 5」.
- **Default:** white with a Control Grey border. Hover fills Hover Grey.
- **Ghost:** no border, Slate text. Hover fills Hover Grey and the text turns ink.
- **Small:** 30px tall, 10px padding, 13px text, 15px icons. The page-move link in the content list is a 28px ghost-small variant.
- **Wide:** full width, 48px, 17px text.
- **Disabled:** Faint Rule fill, Pale Slate text, no pointer. If a `<small>` reason is present it turns stop-ink at full opacity, so a blocked forward button says why.
- **Destructive:** the default button with Signal Red Ink text and a Red Ring border. Hover fills Blush and the border turns Signal Red. It is the confirm verb of a delete dialog and nothing else.
- **Icon button:** 32px square, transparent, Slate icon, with a 7% ink wash on hover.
- **Card actions:** 28px ghost-small buttons (8px side padding) in a row under a board card, bled -8px so the labels align with the card text.
- **Focus:** a 2px Route Green outline with a 2px offset, everywhere.

### Route band and stations (signature)
The 84px Platform-tinted band holds three stations joined by rails. Each station is a 22px dot with a 3px border, a 17px/700 name and a 13px sub-line that begins with the bold state word.
- **지남 (done):** solid ink dot, ink word.
- **여기 (here):** white dot with a Route Green border and 5px go-ring halo, green word.
- **막힘 (block):** solid Signal Red dot (with stop-ring halo when current), stop-ink word.
- **아직 (todo):** white dot with a Control Grey border, name and sub-line in Pale Slate.
- **Rails:** 4px, 32–260px long. Dashed Control Grey when ahead, solid ink when travelled, animated on departure.
- Stations are buttons. Hover shows a 5% ink wash on an 8px-radius hit area.

### Segmented control
A two-cell switch for size (IG/LINE), with a 6px radius, a Control Grey outline and a divider between cells. Each cell holds a 14px/700 label over a 12px count. The selected cell fills with ink and white text (its count turns Hairline grey). Hover is Hover Grey and focus is an inset green outline.

### Selected template card (step 3 strip, 2026-12-10)
Below the size switch, under a 「선택한 템플릿」 header, sits a 6px-radius Control Grey outlined box (10px 12px padding) in place of the old A/B/C frame switch: the template name (14px/700) with a 「기본」 tag for a built-in, then the one-line description (13px Slate), then 「틀 A · 카테고리 띠」 (12px Mute). When the work's theme or text sizes differ from the template, an amber tag 「템플릿과 달라짐」 (warn-soft fill, warn-ink text) joins the name. A small secondary button (「이름·설명 고치기 / 저장」 or 「다른 템플릿으로 저장」) opens the save dialog. It wraps at word boundaries (keep-all) when the strip is narrow.

### Switch
A 34×20 track (28×16 in the small variant) in Control Grey that turns Route Green when on, with a white knob that slides on the house ease. The label sits to the right at 14px (12.5px Slate for small).

### Chips
These are branch pickers in step 1. They are 38px pills (19px radius) with a Control Grey border, a 600 label and a 13px Slate count. When checked they get a Route Green border with a 1px inset and a go-soft fill.

### Inputs / Fields
- **Form field:** 42px, 6px radius, Control Grey border, white.
- **Inline cell input (content rows, category names):** 32px, 4px radius, borderless and transparent at rest. Hover reveals a Control Grey border on white so the field reads as text until you reach for it.
- **Focus (all fields):** Route Green border with a 3px go-ring halo, no outline.
- **Invalid:** stop-ink text and a Signal Red border.
- **Paste box:** 8px radius, Noto Sans JP 13.5/1.7, `white-space: pre` with tab stops so the sheet keeps its columns. The placeholder uses the UI face.

### Native select
Clinic and branch pickers are native `<select>` elements in the UI face, white with a Control Grey border and a 6px radius. In the top bar they are 34px tall, 14px/600, 8px side padding and at most 200px wide; as a dialog field they are 42px with 10px padding. Focus is the green border and 3px go-ring halo of a text field.

### Page list (step 3 strip)
Each page is a 3-column item: the page number (17px/800, zero-padded 「01」), a thumbnail (2px radius, Control Grey outline) and a meta stack. The meta stack holds the row range, 「주석 포함」 when present, the 「직접 넘김」 tag when the designer forced the page break, a 4px fill bar (Faint Rule track, Slate fill, Signal Amber when over 100%), 「채움 N%」 and an amber warning count. Meta labels do not wrap. The current page gets a go-soft fill, a green number and a green 1px-plus-1px thumbnail outline. Below 860px the list becomes a horizontal scroller of centred thumbnails.

### Tag
A 3px-radius outlined label (12px/600, 5px side padding, Control Grey border, Slate text, white) that marks a manual decision such as 「직접 넘김」. It appears both in the page list and on the 「N페이지」 boundary, and as 「기본 · 모든 클리닉」 on built-in template cards.

### Work card (「작업 목록」 board)
A printout pinned to a board: flat, borderless, no fill, read by its picture first.
- **Tile:** a 4:5 Preview Well tile (8px radius) holding the first IG page scaled to the tile width minus 10px insets, drawn as a white sheet with the sheet-on-table shadow. On the 작업 tab the whole tile is the open button; hover lifts the well to Hover Grey and focus is the house outline at a 3px offset. On the 템플릿 tab the tile is not pressable and has no hover. While the page renders, a white 10px-inset panel pulses (opacity .35 to .7, 1.2s); a work without a sheet says 「시트를 아직 넣지 않았습니다」 and a failed render 「미리보기를 그리지 못했습니다」, both centred at 13px Slate.
- **Body:** 10px under the tile with a 2px side inset: the name at 15px/600 (a text button that turns Route Green on hover), a 13px Slate meta line (branch in the sheet face · 「template」 · 틀 X · N개 or 시트 없음), then a 수정 line whose date sits at the right in ink tabular 600. Each line ellipsizes rather than wraps.
- **Actions:** the card-action row (복사 · 지우기; a user template also gets 이름·설명 바꾸기, a built-in only 복사). Template cards show the one-line description above the frame line.
- **Template kinds:** on the 템플릿 tab cards are grouped per kind under a 17px/700 header on a 2px ink rule, with a 14px/600 count (or 「추후」) and the kind's note in 13px Slate at the right. A kind with no frames yet says so in a 14px Slate line.
- **Empty board:** a centred 520px column with a 17px/600 line, a fine-print hint and one button: primary 「새 작업」 when a clinic exists, default 「클리닉 추가」 when none does (the header's 「새 작업」 is disabled then).

### Template pick card (「새 작업」 dialog)
A radio rendered as a picture. The template tile sits inside a 2px transparent border with 2px padding at a 10px radius; hover shows the border in Control Grey, checked turns it Route Green and the 14px/600 title beneath turns green too, over a 12.5px/500 Slate line (틀 X · name · 내 템플릿). Focus is the 2px green outline. Cards fill `minmax(150px, 1fr)` at 16px 14px gaps under 14px/700 kind headers ruled with 1px Hairline, so the form stays quieter than the board. The dialog's upper row is the name field beside a 240px branch select.

### Content timetable (step 3 「내용」 tab)
- **Sticky header:** white, 12px/600 Slate, 2px ink rule below. Columns are 46px row no. / name / 88px price class / 104px price.
- **Page boundary:** a 2px ink rule with 「N페이지」 (15px/800, tabular) followed by a Slate size and row-range line and the optional 「직접 넘김」 tag.
- **Category header:** inline-editable 14px/700 name with a 1px Hairline below and a ghost-small 「N페이지로 넘기기」 link at the right.
- **Item row:** a 6px-radius row with a Faint Rule separator. The row number is right-aligned 12.5px Slate, the price is right-aligned 700 with a ₩ prefix, and the price-class badge sits in the third column. A selected row fills go-soft and expands extra fields. A blocked row fills stop-soft, with error text in stop-ink and warning text in warn-ink beneath.
- **Narrow (<480px container):** the badge drops under the name.

### Review table (step 2)
A full-width ruled table at 14px with a sticky white header (12.5px/600 Slate, 2px ink rule), 10px cells and Faint Rule separators. The result price and source price columns are right-aligned. Blocked rows tint stop-soft and warning rows tint warn-soft. The status column states 「일치」 in Pale Slate or an iconed message in stop-ink/warn-ink with default-small fix buttons. At ≤860px each row becomes a stacked 3-column grid card that keeps its tint.

### Gate banner (step 2)
A full-width band directly under the route that gives the verdict. It has a 36px icon cell, a 21px/700 verdict and a 14px Slate reason line, with a 44px primary button at the right. Blocked: stop-soft band, Signal Red icon, stop-ink verdict, and the forward button disabled. Warning: amber-ink icon. OK: check icon, no tint.

### Callouts
Inline notices at 8px radius with 14px 16px padding and a leading icon: stop-soft/stop-ink for blocks, warn-soft/warn-ink for warnings. Body text inside returns to ink.

### Tabs
Text tabs at 15px/600 in Slate. The selected tab turns ink with a 2px ink underline that overlaps the 1px Hairline below the tab row. In the board header the tabs stretch to the full 56px with 12px side padding and carry a 13px/600 Slate count (「작업 3」, 「템플릿 3」) that stays Slate whether or not the tab is selected.

### Dialog
An overlay with a 10px radius and white fill, `min(920px, 100vw − 32px)` wide (880px for 「새 작업」, 600px for the small name, branch and confirm dialogs), using the dialog shadow and a 45% ink backdrop. It has a ruled header (17px/700 title, Slate count, icon close), a scrolling body and a ruled footer (fine print, default and primary buttons). The full-view variant sizes to content on the grey well. The confirm variant (「작업 지우기」, 「템플릿 지우기」, 「클리닉 지우기」) carries a 15px/1.6 question, a 14px Slate consequence line, and a footer of 「취소」 (default, focused first) beside the destructive verb; the clinic-edit footer keeps a ghost-small 「클리닉 지우기」 at its left.

### Toast
An ink pill-rectangle (8px radius, white 14px text, 11px 16px padding, at most 440px) that eases in from 6px above. On desktop it sits at the top-bar centre. At ≤1180px it moves to the bottom-right corner, and at ≤860px it spans the top edge.

### Guided tour
The tour has two parts. A spotlight ring (10px radius, 3px Route Green ring plus a 30% ink scrim cast by a 9999px spread) glides between targets on the house ease. A 360px white popover with the tour shadow holds a 17px/700 heading and 14px/1.65 Slate body. Its footer holds a tabular 「n / N」 counter at the left, then the ghost 「그만 보기」, default 「이전」 and primary 「다음」 (「마치기」 on the last step) buttons at 34px.

## Do's and Don'ts

### Do:
- **Do** express progress as stations on the route band with one of 지남·여기·막힘·아직, using a 4px ink track for travelled and a dashed Control Grey track for ahead.
- **Do** separate rows with 1px Faint Rule and mark headers and page boundaries with a 2px ink rule. Label each page boundary 「N페이지」.
- **Do** set compared numbers in tabular figures, and right-align prices and source prices in their own column.
- **Do** keep Route Green for pressable things and current position. The segmented control and tabs show their selection in ink.
- **Do** use the fill colour (stop, warn) for dots, bars, borders and the blocked gate icon, and the ink colour (stop-ink, warn-ink) for text and the icons beside it.
- **Do** keep the preview on the neutral grey well with the sheet-on-table shadow, so it reads as the PNG about to be saved.
- **Do** keep output-card fonts and colours inside the card preview and the price-class badges.
- **Do** show saved work and templates as their first page on a 4:5 Preview Well tile, with the sheet-on-table shadow on the page and nothing on the card.
- **Do** confirm a deletion in its own small dialog, with the verb in Signal Red Ink on a Red Ring border.

### Don't:
- **Don't** colour normal state. 「일치」, a full page and a done station stay uncoloured.
- **Don't** use Route Green as decoration, for headings, or for the selected segment or tab.
- **Don't** use Signal Amber (#F2A900) as a text colour. Use Amber Ink.
- **Don't** put shadows on panels, rows, banners or columns. Only floating layers cast.
- **Don't** use LINE Seed JP, Montserrat or the card's blue bands and rounded card shadows in the tool chrome.
- **Don't** give a board card a border, shadow or fill. Only the template pick card carries a 2px selection border, and only when hovered or checked.
- **Don't** fill a button with Signal Red, and don't colour a card's ghost 「지우기」. Among action verbs, red belongs to the delete-confirm button alone.
- **Don't** set a native select in the sheet face. Branch names inside `<option>`s stay in the UI face.
