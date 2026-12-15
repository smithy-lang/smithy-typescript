/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */
package software.amazon.smithy.typescript.codegen;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import org.junit.jupiter.api.Test;

public class DocumentationConverterTest {

    @Test
    public void passesThroughNullAndEmpty() {
        assertThat(DocumentationConverter.htmlToMarkdown(null), nullValue());
        assertThat(DocumentationConverter.htmlToMarkdown(""), equalTo(""));
    }

    @Test
    public void leavesTextWithoutMarkupUnchanged() {
        String docs = "These are the docs.\nMore.";
        assertThat(DocumentationConverter.htmlToMarkdown(docs), equalTo(docs));
    }

    @Test
    public void closesOpenElements() {
        assertThat(DocumentationConverter.closeOpenElements("Some text.<p/>"), equalTo("Some text.<p/></p>"));
        assertThat(
            DocumentationConverter.closeOpenElements("<p>Use <code>x</code>.<p>Then <b>y"),
            equalTo("<p>Use <code>x</code>.<p>Then <b>y</b></p></p>")
        );
        assertThat(DocumentationConverter.closeOpenElements("<p>One.<br/></p>"), equalTo("<p>One.<br/></p>"));
        assertThat(DocumentationConverter.closeOpenElements("a <bucket-name>"), equalTo("a <bucket-name>"));
    }

    @Test
    public void unwrapsParagraph() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>A name for the log group.</p>"),
            equalTo("A name for the log group.")
        );
    }

    @Test
    public void separatesParagraphsWithABlankLine() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>One.</p> <p>Two.</p>"),
            equalTo("One.\n\nTwo.")
        );
    }

    @Test
    public void collapsesWhitespaceWithinAParagraph() {
        // Model files wrap and indent documentation. Left alone, the indentation would be
        // read as a Markdown code block.
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>One\n            two\n            three.</p>"),
            equalTo("One two three.")
        );
    }

    @Test
    public void convertsAnchorToMarkdownLink() {
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<p>For more information, see <a href=\"https://docs.aws.amazon.com/x.html\">Task "
                    + "Definitions</a> in the guide.</p>"
            ),
            equalTo(
                "For more information, see [Task Definitions](https://docs.aws.amazon.com/x.html) in the guide."
            )
        );
    }

    @Test
    public void usesTheHrefAsTextForAnEmptyAnchor() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<a href=\"https://example.com\"></a>"),
            equalTo("[https://example.com](https://example.com)")
        );
    }

    @Test
    public void keepsAnchorTextWhenThereIsNoHref() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>See <a>the guide</a>.</p>"),
            equalTo("See the guide.")
        );
    }

    @Test
    public void delimitsLinkDestinationsContainingParentheses() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<a href=\"https://example.com/a_(b)\">x</a>"),
            equalTo("[x](<https://example.com/a_(b)>)")
        );
    }

    @Test
    public void convertsCodeToACodeSpan() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Supplied from <code>family</code>.</p>"),
            equalTo("Supplied from `family`.")
        );
    }

    @Test
    public void lengthensTheDelimiterWhenCodeContainsABacktick() {
        assertThat(DocumentationConverter.htmlToMarkdown("<code>a`b</code>"), equalTo("``a`b``"));
    }

    @Test
    public void convertsEmphasis() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>in the <i>Developer Guide</i>.</p>"),
            equalTo("in the *Developer Guide*.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>a <b>bold</b> word</p>"),
            equalTo("a **bold** word")
        );
    }

    @Test
    public void movesWhitespaceOutsideEmphasisDelimiters() {
        // Markdown requires the delimiters to sit against the text they emphasize.
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>a<b> bold </b>word</p>"),
            equalTo("a **bold** word")
        );
    }

    @Test
    public void convertsListItemsThatWrapTheirTextInAParagraph() {
        // Models almost always write items as <li><p>text</p></li>. A conversion that
        // handles the tags in the wrong order leaves the marker alone on its own line.
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<ul> <li><p>First item.</p></li> <li><p>Second item.</p></li> </ul>"
            ),
            equalTo("- First item.\n- Second item.")
        );
    }

    @Test
    public void convertsListItemsWithoutAParagraph() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<ul><li>First</li><li>Second</li></ul>"),
            equalTo("- First\n- Second")
        );
    }

    @Test
    public void numbersOrderedListItems() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<ol><li><p>First</p></li><li><p>Second</p></li></ol>"),
            equalTo("1. First\n2. Second")
        );
    }

    @Test
    public void indentsNestedLists() {
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<ul><li><p>Outer</p><ul><li><p>Inner</p></li></ul></li></ul>"
            ),
            equalTo("- Outer\n\n  - Inner")
        );
    }

    @Test
    public void alignsContinuationLinesOfAListItem() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<ul><li><p>One.</p><p>Two.</p></li></ul>"),
            equalTo("- One.\n\n  Two.")
        );
    }

    @Test
    public void convertsDefinitionLists() {
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<dl><dt>Permissions</dt><dd><p>You must have access.</p></dd></dl>"
            ),
            equalTo("- **Permissions**\n\n  You must have access.")
        );
    }

    @Test
    public void convertsASingleLineCalloutToABlockQuote() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<note><p>Be careful.</p></note>"),
            equalTo("> **Note:** Be careful.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<important><p>Read this.</p></important>"),
            equalTo("> **Important:** Read this.")
        );
    }

    @Test
    public void quotesEveryLineOfAMultiLineCallout() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<note><p>One.</p><p>Two.</p></note>"),
            equalTo("> **Note:**\n>\n> One.\n>\n> Two.")
        );
    }

    @Test
    public void convertsHeadings() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<h2>Title</h2><p>Body.</p>"),
            equalTo("## Title\n\nBody.")
        );
    }

    @Test
    public void convertsPreformattedTextToAFencedBlock() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Example:</p><pre>a = 1\nb = 2</pre>"),
            equalTo("Example:\n\n```\na = 1\nb = 2\n```")
        );
    }

    @Test
    public void discardsTagsThatCarryNoFormatting() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>a <span>b</span> <replaceable>c</replaceable></p>"),
            equalTo("a b c")
        );
    }

    @Test
    public void leavesTypeScriptGenericsAlone() {
        // Documentation written by hand reaches this converter too, and a generic must not
        // be interpreted as HTML by the editor hover.
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Returns Array<string> values.</p>"),
            equalTo("Returns Array&lt;string&gt; values.")
        );
    }

    @Test
    public void dropsInlineMarkupInsideCode() {
        // Models italicize the variable parts of an ARN. Markdown has no formatting inside
        // a code span, so the tags are dropped and the text kept.
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<p>Of the form <code>arn:aws:acm:<i>region</i>:<i>account</i>:certificate/<i>id</i></code>.</p>"
            ),
            equalTo("Of the form `arn:aws:acm:region:account:certificate/id`.")
        );
    }

    @Test
    public void keepsAnchorTextInsideCode() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<code><a href=\"https://example.com\">value</a></code>"),
            equalTo("`value`")
        );
    }

    @Test
    public void leavesDocumentationPlaceholdersAlone() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Use <code>arn:aws:s3:::<bucket-name></code> here.</p>"),
            equalTo("Use `arn:aws:s3:::<bucket-name>` here.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Replace <account-id> with your account.</p>"),
            equalTo("Replace &lt;account-id&gt; with your account.")
        );
    }

    @Test
    public void keepsNamedEntitiesOutsideOfCode() {
        // Markdown renderers resolve these, and decoding them would reintroduce the bare
        // characters that need to stay escaped.
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>a &lt;b&gt; &amp; c</p>"),
            equalTo("a &lt;b&gt; &amp; c")
        );
    }

    @Test
    public void decodesNamedEntitiesInsideCode() {
        // A code span is literal, so an entity left alone would be displayed as written.
        assertThat(DocumentationConverter.htmlToMarkdown("<code>&lt;tag&gt;</code>"), equalTo("`<tag>`"));
    }

    @Test
    public void decodesNumericEntities() {
        assertThat(DocumentationConverter.htmlToMarkdown("<p>a &#150; b</p>"), equalTo("a \u2013 b"));
        assertThat(DocumentationConverter.htmlToMarkdown("<p>&#x41;&#66;</p>"), equalTo("AB"));
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Use &#60;bucket-name&#62;/*.</p>"),
            equalTo("Use &lt;bucket-name&gt;/*.")
        );
    }

    @Test
    public void leavesUnrecognizedEntitiesAlone() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>&ExampleAccountId;</p>"),
            equalTo("&ExampleAccountId;")
        );
    }

    @Test
    public void preservesFencedCodeBlocks() {
        // Usage examples are appended to operation docs as fenced blocks. Their
        // indentation is significant and must survive untouched.
        String docs = """
                      <p>Registers a task.</p>
                      @example
                      ```javascript
                      const input = {
                        family: "STRING_VALUE",
                      };
                      ```
                      @public""";

        assertThat(
            DocumentationConverter.htmlToMarkdown(docs),
            equalTo(
                """
                Registers a task.

                @example
                ```javascript
                const input = {
                  family: "STRING_VALUE",
                };
                ```
                @public"""
            )
        );
    }

    @Test
    public void preservesTheLineStructureOfTsdocBlockTags() {
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "@throws {@link InvalidParameterException} (client fault)\n"
                    + " <p>The parameter is invalid.</p>\n\n@public"
            ),
            equalTo(
                "@throws {@link InvalidParameterException} (client fault)\n\n"
                    + "The parameter is invalid.\n\n@public"
            )
        );
    }

    @Test
    public void treatsABareAngleBracketAsText() {
        // Models write a literal '<' inside code.
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p><code><</code> compares.</p>"),
            equalTo("`<` compares.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>if a < b use <code>x</code></p>"),
            equalTo("if a &lt; b use `x`")
        );
    }

    @Test
    public void toleratesUnclosedElements() {
        assertThat(DocumentationConverter.htmlToMarkdown("<p>Unterminated"), equalTo("Unterminated"));
        assertThat(DocumentationConverter.htmlToMarkdown("<p>a <code>b</p>"), equalTo("a `b`"));
    }

    @Test
    public void toleratesStrayClosingTags() {
        assertThat(DocumentationConverter.htmlToMarkdown("Text</p>"), equalTo("Text"));
    }

    @Test
    public void convertsTheDocumentationFromTheReportedIssue() {
        // https://github.com/aws/aws-sdk-js-v3/issues/6876
        String docs = "<p>Registers a new task definition from the supplied <code>family</code> and "
            + "<code>containerDefinitions</code>. For more information about task definition "
            + "parameters and defaults, see <a href=\"https://docs.aws.amazon.com/AmazonECS/latest/"
            + "developerguide/task_defintions.html\">Amazon ECS Task Definitions</a> in the "
            + "<i>Amazon Elastic Container Service Developer Guide</i>.</p>";

        assertThat(
            DocumentationConverter.htmlToMarkdown(docs),
            equalTo(
                "Registers a new task definition from the supplied `family` and `containerDefinitions`. "
                    + "For more information about task definition\nparameters and defaults, see "
                    + "[Amazon ECS Task\nDefinitions](https://docs.aws.amazon.com/AmazonECS/latest/"
                    + "developerguide/task_defintions.html) in the "
                    + "*Amazon Elastic Container Service\nDeveloper Guide*."
            )
        );
    }

    @Test
    public void unwrapsDocBookLinks() {
        // macie2 and pinpoint cross-reference their own docs this way.
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<p>Replaced by the <link linkend=\"GetAdministratorAccount\">"
                    + "GetAdministratorAccount</link> operation.</p>"
            ),
            equalTo("Replaced by the GetAdministratorAccount operation.")
        );
    }

    @Test
    public void convertsBlockQuote() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("<blockquote>Just quoted.</blockquote>"),
            equalTo("> Just quoted.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<p>Intro</p><blockquote><p>One.</p><p>Two.</p></blockquote><p>After</p>"
            ),
            equalTo("Intro\n\n> One.\n>\n> Two.\n\nAfter")
        );
    }

    @Test
    public void convertsInlineQuote() {
        assertThat(
            DocumentationConverter.htmlToMarkdown("He said <q>hello</q> loudly."),
            equalTo("He said \"hello\" loudly.")
        );
    }

    @Test
    public void keepsTokensThatOnlyLookLikeTags() {
        // All real. wafv2, codebuild and kendra write these inside <code>.
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p> <code><label namespace>:<label from rule></code> </p>"),
            equalTo("`<label namespace>:<label from rule>`")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown(
                "<p>For example, <code><bucket-name>/<path>/<object-name>.zip</code>.</p>"
            ),
            equalTo("For example, `<bucket-name>/<path>/<object-name>.zip`.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Add the <code><HTML>content</HTML></code> tags.</p>"),
            equalTo("Add the `<HTML>content</HTML>` tags.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("Returns Array<string> and Promise<GetObjectCommandOutput>."),
            equalTo("Returns Array&lt;string&gt; and Promise&lt;GetObjectCommandOutput&gt;.")
        );
    }

    @Test
    public void decodesEntitiesForRegexSpecialCharacters() {
        // '$' and '\' are special in a regex replacement, so decoding them used to throw.
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Cost is &#36;5 per unit.</p>"),
            equalTo("Cost is $5 per unit.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Cost is &#x24;5 per unit.</p>"),
            equalTo("Cost is $5 per unit.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p>Path uses &#92;n escape.</p>"),
            equalTo("Path uses \\n escape.")
        );
        assertThat(
            DocumentationConverter.htmlToMarkdown("<p><code>&#36;{var}</code></p>"),
            equalTo("`${var}`")
        );
        // '$1' and '\1' look like group references.
        assertThat(DocumentationConverter.htmlToMarkdown("&#36;1 and &#92;1"), equalTo("$1 and \\1"));
    }

    private static String words(int count) {
        return String.join(" ", java.util.Collections.nCopies(count, "word"));
    }

    private static void assertWithinWidth(String text) {
        for (String line : text.split("\n")) {
            assertThat(line + " (" + line.length() + ")", line.length() <= 135, equalTo(true));
        }
    }

    @Test
    public void leavesShortLinesAlone() {
        String docs = words(20);
        assertThat(DocumentationConverter.htmlToMarkdown(docs), equalTo(docs));
        assertThat(DocumentationConverter.htmlToMarkdown("<p>" + docs + "</p>"), equalTo(docs));
    }

    @Test
    public void wrapsLongPlainText() {
        String wrapped = DocumentationConverter.htmlToMarkdown(words(60));
        assertWithinWidth(wrapped);
        assertThat(wrapped.contains("\n"), equalTo(true));
        assertThat(wrapped.replace("\n", " "), equalTo(words(60)));
    }

    @Test
    public void wrapsLongParagraphAfterConversion() {
        String wrapped = DocumentationConverter.htmlToMarkdown("<p>" + words(60) + "</p><p>Second.</p>");
        assertWithinWidth(wrapped);
        assertThat(wrapped.endsWith("\n\nSecond."), equalTo(true));
    }

    @Test
    public void breaksAtTheLastSpaceThatFits() {
        // Spaces at 130 and 136. The text width is 135, so only the first fits.
        String text = "x".repeat(130) + " " + "y".repeat(5) + " " + words(5);
        String wrapped = DocumentationConverter.htmlToMarkdown(text);
        assertThat(wrapped.substring(0, wrapped.indexOf('\n')), equalTo("x".repeat(130)));
    }

    @Test
    public void breaksAtTheFirstSpaceWhenNothingFits() {
        String token = "x".repeat(200);
        String wrapped = DocumentationConverter.htmlToMarkdown(token + " tail and more");
        assertThat(wrapped, equalTo(token + "\ntail and more"));
    }

    @Test
    public void leavesAnUnbreakableLineAlone() {
        String token = "x".repeat(200);
        assertThat(DocumentationConverter.htmlToMarkdown(token), equalTo(token));
    }

    @Test
    public void doesNotBreakInsideCodeSpan() {
        String code = "`" + "a b ".repeat(10).strip() + "`";
        String text = "x".repeat(120) + " " + code + " tail";
        String wrapped = DocumentationConverter.htmlToMarkdown(text);
        assertThat(wrapped.contains(code), equalTo(true));
    }

    @Test
    public void doesNotBreakInsideLinkDestination() {
        String html = "<p>" + "x".repeat(125) + " <a href=\"https://example.com/a b c\">text</a> tail</p>";
        String wrapped = DocumentationConverter.htmlToMarkdown(html);
        assertThat(wrapped.contains("(<https://example.com/a b c>)"), equalTo(true));
    }

    @Test
    public void doesNotBreakInsideInlineTsdocTag() {
        String tag = "{@link Foo with words}";
        String text = "x".repeat(125) + " " + tag + " tail";
        String wrapped = DocumentationConverter.htmlToMarkdown(text);
        assertThat(wrapped.contains(tag), equalTo(true));
    }

    @Test
    public void doesNotStartALineWithBlockSyntax() {
        for (String start : new String[] {"-", ">", "1.", "+", "@", "___", "~~~", "|"}) {
            // The space before the marker is the preferred break, so it has to be refused.
            String text = "x".repeat(130) + " " + start + "z".repeat(40) + " tail";
            String wrapped = DocumentationConverter.htmlToMarkdown(text);
            String[] lines = wrapped.split("\n");
            assertThat(lines.length > 1, equalTo(true));
            for (int i = 1; i < lines.length; i++) {
                assertThat(lines[i], lines[i].matches("^(?:[-*+#>|=@~_`]|\\d+[.)]).*"), equalTo(false));
            }
        }
    }

    @Test
    public void leavesTablesAndHeadingsInsideQuotesAlone() {
        String row = "> | a | " + words(60) + " |";
        String heading = "> # " + words(60);
        assertThat(DocumentationConverter.wrap(row), equalTo(row));
        assertThat(DocumentationConverter.wrap(heading), equalTo(heading));
    }

    @Test
    public void wrapsSentencesThatStartWithACodeSpanOrTilde() {
        for (
            String text : new String[] {
                "`BucketName` is required. " + words(60),
                "~approximately~ " + words(60),
                "~~struck~~ " + words(60),
            }
        ) {
            String wrapped = DocumentationConverter.htmlToMarkdown(text);
            assertWithinWidth(wrapped);
            assertThat(wrapped.contains("\n"), equalTo(true));
            assertThat(wrapped.replace("\n", " "), equalTo(text));
        }

        String wrapped =
            DocumentationConverter.htmlToMarkdown("<p><code>BucketName</code> is required. " + words(60) + "</p>");
        assertWithinWidth(wrapped);
        assertThat(wrapped.startsWith("`BucketName` is required."), equalTo(true));
        assertThat(wrapped.contains("\n"), equalTo(true));
    }

    @Test
    public void wrapsLinesThatOnlyLookLikeHeadingsOrUnderlines() {
        for (String text : new String[] {"#1 priority " + words(60), "= sign " + words(60), "#hashtag " + words(60)}) {
            String wrapped = DocumentationConverter.wrap(text);
            assertWithinWidth(wrapped);
            assertThat(wrapped.replace("\n", " "), equalTo(text));
            assertThat(wrapped.contains("\n"), equalTo(true));
        }
        String heading = "### " + words(60);
        assertThat(DocumentationConverter.wrap(heading), equalTo(heading));
    }

    @Test
    public void aFenceWithAnInfoStringDoesNotCloseAFence() {
        String inside = "```x``` " + words(60);
        String docs = "```\n" + inside + "\n```\n" + words(60);
        String[] lines = DocumentationConverter.wrap(docs).split("\n");
        assertThat(lines[1], equalTo(inside));
        assertThat(lines[2], equalTo("```"));
        assertWithinWidth(String.join("\n", java.util.Arrays.copyOfRange(lines, 3, lines.length)));
    }

    @Test
    public void neverLeavesALineOfEqualsSigns() {
        String single = "x".repeat(136) + " ===";
        assertThat(DocumentationConverter.wrap(single), equalTo(single));

        for (String text : new String[] {"y".repeat(130) + " more ====", "z".repeat(130) + " === tail words here"}) {
            for (String line : DocumentationConverter.wrap(text).split("\\n")) {
                assertThat(line, line.matches("=+"), equalTo(false));
            }
        }
        assertThat(
            DocumentationConverter.wrap("z".repeat(130) + " === tail words here").split("\\n").length,
            equalTo(2)
        );

        // A setext underline may have trailing spaces or tabs.
        for (String trailing : new String[] {" ", "\t", "  "}) {
            String text = "x".repeat(136) + " ===" + trailing;
            assertThat(DocumentationConverter.wrap(text), equalTo(text));
        }
    }

    @Test
    public void doesNotBreakBeforeAHeadingMarker() {
        String wrapped = DocumentationConverter.wrap("x".repeat(130) + " # " + "z".repeat(10) + " tail");
        assertThat(wrapped.split("\n")[0], equalTo("x".repeat(130) + " #"));
    }

    @Test
    public void mayBreakBeforeAHashThatIsNotAHeading() {
        String wrapped = DocumentationConverter.wrap("x".repeat(130) + " #1" + "z".repeat(40) + " tail");
        assertThat(wrapped.split("\n")[0], equalTo("x".repeat(130)));
    }

    @Test
    public void aShorterFenceDoesNotCloseALongerOne() {
        String backticks = "`````\ncode\n```\n" + words(60) + "\n`````";
        String tildes = "~~~~\ncode\n~~~\n" + words(60) + "\n~~~~";
        assertThat(DocumentationConverter.wrap(backticks), equalTo(backticks));
        assertThat(DocumentationConverter.wrap(tildes), equalTo(tildes));
        String longer = "`````\ncode\n``````\n" + words(60);
        assertWithinWidth(DocumentationConverter.wrap(longer).substring("`````\ncode\n``````\n".length()));
    }

    @Test
    public void doesNotWrapTildeFences() {
        String docs = "Intro.\n~~~\n" + words(60) + "\n~~~\nOutro.";
        assertThat(DocumentationConverter.wrap(docs), equalTo(docs));
    }

    @Test
    public void wrapsAfterAFenceCloses() {
        String docs = "~~~\ncode\n~~~\n" + words(60);
        assertWithinWidth(DocumentationConverter.wrap(docs).substring("~~~\ncode\n~~~\n".length()));
    }

    @Test
    public void keepsTheSpaceBeforeAFence() {
        String docs = "A ```x <p>y</p> z``` B";
        assertThat(DocumentationConverter.htmlToMarkdown(docs), equalTo(docs));
        assertThat(DocumentationConverter.htmlToMarkdown("<b>A</b> ```a``` ```b```"), equalTo("**A** ```a``` ```b```"));
    }

    @Test
    public void doesNotWrapFencedBlocks() {
        String longLine = words(60);
        String docs = "Intro.\n```\n" + longLine + "\n```\nOutro.";
        assertThat(DocumentationConverter.htmlToMarkdown(docs), equalTo(docs));
        String converted =
            DocumentationConverter.htmlToMarkdown("<p>Intro &amp; more.</p>\n```\n" + longLine + "\n```");
        assertThat(converted.contains("\n" + longLine + "\n"), equalTo(true));
    }

    @Test
    public void doesNotWrapHeadingsTagLinesOrIndentedCode() {
        String heading = "# " + words(60);
        String tag = "@throws {@link Foo} " + words(60);
        String indented = "    " + words(60);
        assertThat(DocumentationConverter.htmlToMarkdown(heading), equalTo(heading));
        assertThat(DocumentationConverter.htmlToMarkdown(tag), equalTo(tag));
        assertThat(DocumentationConverter.htmlToMarkdown(indented), equalTo(indented));
    }

    @Test
    public void indentsWrappedListItems() {
        String wrapped = DocumentationConverter.htmlToMarkdown("<ul><li>" + words(60) + "</li><li>Two.</li></ul>");
        assertWithinWidth(wrapped);
        String[] lines = wrapped.split("\n");
        assertThat(lines[0].startsWith("- word"), equalTo(true));
        assertThat(lines[1].startsWith("  word"), equalTo(true));
        assertThat(wrapped.endsWith("- Two."), equalTo(true));
    }

    @Test
    public void indentsWrappedOrderedListItems() {
        String wrapped = DocumentationConverter.htmlToMarkdown("<ol><li>" + words(60) + "</li></ol>");
        assertWithinWidth(wrapped);
        assertThat(wrapped.split("\n")[1].startsWith("   word"), equalTo(true));
    }

    @Test
    public void survivesPrefixesWiderThanTheWrapWidth() {
        String deepList = " ".repeat(200) + "- " + words(60);
        String deepQuote = "> ".repeat(75) + words(60);
        assertThat(DocumentationConverter.wrap(deepList).replaceAll("\\s+", " ").strip(), equalTo("- " + words(60)));
        assertThat(
            DocumentationConverter.wrap(deepQuote).replace("> ", "").replaceAll("\\s+", " ").strip(),
            equalTo(words(60))
        );
    }

    @Test
    public void aFenceMarkerInProseDoesNotDisableWrapping() {
        String wrapped =
            DocumentationConverter.wrap("Prefix with one fence marker ``` here.\n" + words(60) + "\n" + words(60));
        assertWithinWidth(wrapped);
    }

    @Test
    public void wrapsAroundInlineTripleBackticks() {
        String wrapped = DocumentationConverter.wrap(words(60) + " ```x``` " + words(60));
        assertWithinWidth(wrapped);
        assertThat(wrapped.contains("```x```"), equalTo(true));
    }

    @Test
    public void prefixesWrappedBlockQuoteLines() {
        String wrapped = DocumentationConverter.htmlToMarkdown("<note>" + words(60) + "</note>");
        assertWithinWidth(wrapped);
        for (String line : wrapped.split("\n")) {
            assertThat(line, line.startsWith("> "), equalTo(true));
        }
    }
}
