import { Extension } from "@tiptap/core";
import Suggestion, { type SuggestionOptions } from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import tippy, { type Instance as TippyInstance } from "tippy.js";

import SlashCommandMenu, {
  type SlashCommandMenuHandle,
} from "@/components/editor/SlashCommandMenu";
import { SLASH_COMMAND_ITEMS } from "@/components/editor/extensions/slashCommandItems";

/**
 * "/" চাপলে ট্রিগার হয় -- @tiptap/suggestion দিয়ে টেক্সট ম্যাচিং হয়, আর
 * tippy.js দিয়ে popup পজিশনিং হয় (cursor-এর ঠিক নিচে ভাসমান মেনু)।
 */
export const SlashCommand = Extension.create({
  name: "slashCommand",

  addOptions() {
    return {
      suggestion: {
        char: "/",
        startOfLine: false,
        command: ({ editor, range, props }) => {
          props.command({ editor, range });
        },
      } as Partial<SuggestionOptions>,
    };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
        items: ({ query }: { query: string }) =>
          SLASH_COMMAND_ITEMS.filter((item) =>
            item.title.toLowerCase().includes(query.toLowerCase()),
          ),
        render: () => {
          let component: ReactRenderer<SlashCommandMenuHandle>;
          let popup: TippyInstance[];

          return {
            onStart: (props) => {
              component = new ReactRenderer(SlashCommandMenu, {
                props: {
                  items: props.items,
                  command: (item: (typeof SLASH_COMMAND_ITEMS)[number]) =>
                    item.command({ editor: props.editor, range: props.range }),
                },
                editor: props.editor,
              });

              if (!props.clientRect) return;

              popup = tippy("body", {
                getReferenceClientRect: () => props.clientRect!() as DOMRect,
                appendTo: () => document.body,
                content: component.element,
                showOnCreate: true,
                interactive: true,
                trigger: "manual",
                placement: "bottom-start",
              });
            },
            onUpdate: (props) => {
              component.updateProps({
                items: props.items,
                command: (item: (typeof SLASH_COMMAND_ITEMS)[number]) =>
                  item.command({ editor: props.editor, range: props.range }),
              });
              if (!props.clientRect) return;
              popup[0]?.setProps({ getReferenceClientRect: () => props.clientRect!() as DOMRect });
            },
            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                popup[0]?.hide();
                return true;
              }
              return component.ref?.onKeyDown(props) ?? false;
            },
            onExit: () => {
              popup[0]?.destroy();
              component.destroy();
            },
          };
        },
      }),
    ];
  },
});