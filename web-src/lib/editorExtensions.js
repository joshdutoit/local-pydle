import {
  acceptCompletion,
  autocompletion,
  completeFromList,
  completionKeymap,
} from "@codemirror/autocomplete";
import {
  indentWithTab,
  insertNewlineAndIndent,
  insertNewlineKeepIndent,
} from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { Prec } from "@codemirror/state";
import { csharp } from "@replit/codemirror-lang-csharp";
import { keymap } from "@codemirror/view";

const PYTHON_EXTENSIONS = [python(), keymap.of([indentWithTab])];
const INDENT_UNIT = "    ";

const CSHARP_COLORS = [
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "brown",
  "black",
  "white",
];

const CSHARP_COMPLETIONS = [
  completionWithCursor({
    label: "pydle",
    insert: 'pydle(x, y, "", "white")',
    cursorOffset: "pydle(".length,
    type: "function",
    detail: "Write one cell into the 5x5 Pydle grid",
    info: "pydle(x, y, char, color) updates one tile. x and y must be between 0 and 4.",
  }),
  blockCompletion({
    label: "for",
    header: "for (var index = 0; index < 5; index++)",
    detail: "Indexed loop",
  }),
  blockCompletion({
    label: "foreach",
    header: "foreach (var item in items)",
    detail: "Collection loop",
  }),
  blockCompletion({
    label: "if",
    header: "if (condition)",
    detail: "Conditional block",
  }),
  ifElseCompletion(),
  blockCompletion({
    label: "else",
    header: "else",
    detail: "Else block",
  }),
  blockCompletion({
    label: "while",
    header: "while (condition)",
    detail: "Loop while condition is true",
  }),
  completionWithCursor({
    label: "Console.WriteLine",
    insert: 'Console.WriteLine("");',
    cursorOffset: 'Console.WriteLine("'.length,
    type: "method",
    detail: "Write a line to the console",
  }),
  completionWithCursor({
    label: "using System",
    insert: "using System;",
    type: "namespace",
    detail: "Import the System namespace",
  }),
  { label: "var", type: "keyword", detail: "Implicitly typed local variable" },
  { label: "int", type: "type", detail: "32-bit signed integer" },
  { label: "string", type: "type", detail: "UTF-16 string" },
  { label: "bool", type: "type", detail: "Boolean value" },
  { label: "char", type: "type", detail: "Single UTF-16 character" },
  { label: "List", type: "type", detail: "Generic list from System.Collections.Generic" },
  { label: "Dictionary", type: "type", detail: "Generic key/value map" },
  { label: "Console", type: "class", detail: "Standard input and output helpers" },
  { label: "Math", type: "class", detail: "Math helpers" },
  { label: "System", type: "namespace", detail: "Core .NET namespace" },
  { label: "System.Collections.Generic", type: "namespace", detail: "List, Dictionary, HashSet" },
  { label: "return", type: "keyword", detail: "Return from the current method" },
  { label: "break", type: "keyword", detail: "Exit the current loop or switch" },
  { label: "continue", type: "keyword", detail: "Skip to the next loop iteration" },
  { label: "switch", type: "keyword", detail: "Switch expression or statement" },
  { label: "case", type: "keyword", detail: "Switch branch" },
  { label: "default", type: "keyword", detail: "Default switch branch" },
  { label: "true", type: "constant", detail: "Boolean literal" },
  { label: "false", type: "constant", detail: "Boolean literal" },
  { label: "null", type: "constant", detail: "Null literal" },
  { label: "new", type: "keyword", detail: "Construct an object" },
];

const CSHARP_CONSOLE_MEMBERS = [
  completionWithCursor({
    label: "WriteLine",
    insert: 'WriteLine("");',
    cursorOffset: 'WriteLine("'.length,
    type: "method",
    detail: "Write a line to stdout",
  }),
  completionWithCursor({
    label: "Write",
    insert: 'Write("");',
    cursorOffset: 'Write("'.length,
    type: "method",
    detail: "Write to stdout",
  }),
  { label: "Error", type: "property", detail: "Standard error output" },
];

const completeCSharpFromList = completeFromList(CSHARP_COMPLETIONS);

function getLinePrefix(state, pos) {
  const line = state.doc.lineAt(pos);
  return line.text.slice(0, pos - line.from);
}

function getLineIndent(state, pos) {
  const line = state.doc.lineAt(pos);
  const match = line.text.match(/^\s*/);
  return match ? match[0] : "";
}

function csharpEnter(view) {
  const { state } = view;
  const { main } = state.selection;
  const line = state.doc.lineAt(main.from);

  if (!main.empty) {
    return insertNewlineAndIndent(view);
  }

  if (!/\S/.test(line.text)) {
    return insertNewlineKeepIndent(view);
  }

  return insertNewlineAndIndent(view);
}

function applyCompletionText(view, from, to, text, cursorOffset = text.length) {
  view.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: from + cursorOffset },
    scrollIntoView: true,
    userEvent: "input.complete",
  });
}

function completionWithCursor({
  label,
  insert,
  cursorOffset,
  type,
  detail,
  info,
}) {
  return {
    label,
    type,
    detail,
    info,
    apply(view, _completion, from, to) {
      applyCompletionText(view, from, to, insert, cursorOffset);
    },
  };
}

function blockCompletion({ label, header, detail }) {
  return {
    label,
    type: "keyword",
    detail,
    apply(view, _completion, from, to) {
      const baseIndent = getLineIndent(view.state, from);
      const innerIndent = `${baseIndent}${INDENT_UNIT}`;
      const text = `${header} {\n${innerIndent}\n${baseIndent}}`;
      applyCompletionText(view, from, to, text, `${header} {\n${innerIndent}`.length);
    },
  };
}

function ifElseCompletion() {
  return {
    label: "ifelse",
    type: "keyword",
    detail: "Conditional with else",
    apply(view, _completion, from, to) {
      const baseIndent = getLineIndent(view.state, from);
      const innerIndent = `${baseIndent}${INDENT_UNIT}`;
      const text = [
        "if (condition) {",
        innerIndent,
        `${baseIndent}} else {`,
        innerIndent,
        `${baseIndent}}`,
      ].join("\n");
      applyCompletionText(view, from, to, text, `if (condition) {\n${innerIndent}`.length);
    },
  };
}

function completePydleColors(context) {
  const before = getLinePrefix(context.state, context.pos);
  const match = before.match(/pydle\([^)]*,\s*"[^"]*",\s*"([a-z]*)$/i);
  if (!match) {
    return null;
  }

  const typed = match[1] || "";
  if (!context.explicit && !typed) {
    return null;
  }

  return {
    from: context.pos - typed.length,
    options: CSHARP_COLORS.map((color) => ({
      label: color,
      type: "constant",
      detail: "Pydle color",
    })),
    validFor: /^[a-z]*$/i,
  };
}

function completeConsoleMembers(context) {
  const before = getLinePrefix(context.state, context.pos);
  const match = before.match(/\bConsole\.(\w*)$/);
  if (!match) {
    return null;
  }

  const typed = match[1] || "";
  if (!context.explicit && !typed) {
    return null;
  }

  return {
    from: context.pos - typed.length,
    options: CSHARP_CONSOLE_MEMBERS,
    validFor: /^\w*$/,
  };
}

const CSHARP_EXTENSIONS = [
  csharp(),
  autocompletion({
    activateOnTyping: true,
    defaultKeymap: false,
    override: [completePydleColors, completeConsoleMembers, completeCSharpFromList],
  }),
  Prec.highest(
    keymap.of([
      { key: "Enter", run: csharpEnter },
      { key: "Tab", run: acceptCompletion },
      ...completionKeymap.filter((binding) => binding.key !== "Enter"),
    ]),
  ),
];

export const LANGUAGE_EXTENSIONS = {
  python: PYTHON_EXTENSIONS,
  csharp: CSHARP_EXTENSIONS,
};

export const LANGUAGE_HINTS = {
  python: "Run Python in-browser with the same pydle(x, y, char, color) contract.",
  csharp: "C# autocomplete includes pydle(...), color names, loops, and common Console helpers. Use Tab to accept suggestions. Brace-only lines do not count toward the limit.",
};
