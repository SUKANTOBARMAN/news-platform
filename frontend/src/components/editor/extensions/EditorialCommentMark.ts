import { Mark, mergeAttributes } from "@tiptap/core";

/**
 * এটা একটা Mark (Node না) -- সিলেক্ট করা টেক্সট রেঞ্জকে হাইলাইট করে,
 * comment_key attribute দিয়ে backend-এর ArticleEditorialComment টেবিলের
 * থ্রেডের সাথে সংযুক্ত থাকে। এই মার্ক ইচ্ছাকৃতভাবে getReadOnlyExtensions()-এ
 * অন্তর্ভুক্ত করা হয়নি -- এগুলো শুধু নিউজরুমের ভেতরের নোট, পাঠক কখনো দেখবে না।
 */
export const EditorialCommentMark = Mark.create({
  name: "editorialComment",

  addAttributes() {
    return {
      commentKey: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-comment-key]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-comment-key": HTMLAttributes.commentKey,
        class: "editorial-comment-highlight",
      }),
      0,
    ];
  },
});