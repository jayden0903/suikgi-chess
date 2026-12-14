import { createRequire } from "node:module";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
// \0rolldown/runtime.js
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
/**
* @license
* Copyright (c) 2025, Jeff Hlywa (jhlywa@gmail.com)
* All rights reserved.
*
* Redistribution and use in source and binary forms, with or without
* modification, are permitted provided that the following conditions are met:
*
* 1. Redistributions of source code must retain the above copyright notice,
*    this list of conditions and the following disclaimer.
* 2. Redistributions in binary form must reproduce the above copyright notice,
*    this list of conditions and the following disclaimer in the documentation
*    and/or other materials provided with the distribution.
*
* THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
* AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
* IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
* ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
* LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
* CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
* SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
* INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
* CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
* ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
* POSSIBILITY OF SUCH DAMAGE.
*/
// src/engine/stockfish.ts
var import_chess = (/* @__PURE__ */ __commonJSMin(((exports) => {
	function rootNode(comment) {
		return comment !== null ? {
			comment,
			variations: []
		} : { variations: [] };
	}
	function node(move, suffix, nag, comment, variations) {
		const node = {
			move,
			variations
		};
		if (suffix) node.suffix = suffix;
		if (nag) node.nag = nag;
		if (comment !== null) node.comment = comment;
		return node;
	}
	function lineToTree(...nodes) {
		const [root, ...rest] = nodes;
		let parent = root;
		for (const child of rest) if (child !== null) {
			parent.variations = [child, ...child.variations];
			child.variations = [];
			parent = child;
		}
		return root;
	}
	function pgn(headers, game) {
		if (game.marker && game.marker.comment) {
			let node = game.root;
			while (true) {
				const next = node.variations[0];
				if (!next) {
					node.comment = game.marker.comment;
					break;
				}
				node = next;
			}
		}
		return {
			headers,
			root: game.root,
			result: (game.marker && game.marker.result) ?? void 0
		};
	}
	function peg$subclass(child, parent) {
		function C() {
			this.constructor = child;
		}
		C.prototype = parent.prototype;
		child.prototype = new C();
	}
	function peg$SyntaxError(message, expected, found, location) {
		var self = Error.call(this, message);
		// istanbul ignore next Check is a necessary evil to support older environments
		if (Object.setPrototypeOf) Object.setPrototypeOf(self, peg$SyntaxError.prototype);
		self.expected = expected;
		self.found = found;
		self.location = location;
		self.name = "SyntaxError";
		return self;
	}
	peg$subclass(peg$SyntaxError, Error);
	function peg$padEnd(str, targetLength, padString) {
		padString = padString || " ";
		if (str.length > targetLength) return str;
		targetLength -= str.length;
		padString += padString.repeat(targetLength);
		return str + padString.slice(0, targetLength);
	}
	peg$SyntaxError.prototype.format = function(sources) {
		var str = "Error: " + this.message;
		if (this.location) {
			var src = null;
			var k = 0;
			for (; k < sources.length; k++) if (sources[k].source === this.location.source) {
				src = sources[k].text.split(/\r\n|\n|\r/g);
				break;
			}
			var s = this.location.start;
			var offset_s = this.location.source && typeof this.location.source.offset === "function" ? this.location.source.offset(s) : s;
			var loc = this.location.source + ":" + offset_s.line + ":" + offset_s.column;
			if (src) {
				var e = this.location.end;
				var filler = peg$padEnd("", offset_s.line.toString().length, " ");
				var line = src[s.line - 1];
				var hatLen = (s.line === e.line ? e.column : line.length + 1) - s.column || 1;
				str += "\n --> " + loc + "\n" + filler + " |\n" + offset_s.line + " | " + line + "\n" + filler + " | " + peg$padEnd("", s.column - 1, " ") + peg$padEnd("", hatLen, "^");
			} else str += "\n at " + loc;
		}
		return str;
	};
	peg$SyntaxError.buildMessage = function(expected, found) {
		var DESCRIBE_EXPECTATION_FNS = {
			literal: function(expectation) {
				return "\"" + literalEscape(expectation.text) + "\"";
			},
			class: function(expectation) {
				var escapedParts = expectation.parts.map(function(part) {
					return Array.isArray(part) ? classEscape(part[0]) + "-" + classEscape(part[1]) : classEscape(part);
				});
				return "[" + (expectation.inverted ? "^" : "") + escapedParts.join("") + "]";
			},
			any: function() {
				return "any character";
			},
			end: function() {
				return "end of input";
			},
			other: function(expectation) {
				return expectation.description;
			}
		};
		function hex(ch) {
			return ch.charCodeAt(0).toString(16).toUpperCase();
		}
		function literalEscape(s) {
			return s.replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, function(ch) {
				return "\\x0" + hex(ch);
			}).replace(/[\x10-\x1F\x7F-\x9F]/g, function(ch) {
				return "\\x" + hex(ch);
			});
		}
		function classEscape(s) {
			return s.replace(/\\/g, "\\\\").replace(/\]/g, "\\]").replace(/\^/g, "\\^").replace(/-/g, "\\-").replace(/\0/g, "\\0").replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\x00-\x0F]/g, function(ch) {
				return "\\x0" + hex(ch);
			}).replace(/[\x10-\x1F\x7F-\x9F]/g, function(ch) {
				return "\\x" + hex(ch);
			});
		}
		function describeExpectation(expectation) {
			return DESCRIBE_EXPECTATION_FNS[expectation.type](expectation);
		}
		function describeExpected(expected) {
			var descriptions = expected.map(describeExpectation);
			var i, j;
			descriptions.sort();
			if (descriptions.length > 0) {
				for (i = 1, j = 1; i < descriptions.length; i++) if (descriptions[i - 1] !== descriptions[i]) {
					descriptions[j] = descriptions[i];
					j++;
				}
				descriptions.length = j;
			}
			switch (descriptions.length) {
				case 1: return descriptions[0];
				case 2: return descriptions[0] + " or " + descriptions[1];
				default: return descriptions.slice(0, -1).join(", ") + ", or " + descriptions[descriptions.length - 1];
			}
		}
		function describeFound(found) {
			return found ? "\"" + literalEscape(found) + "\"" : "end of input";
		}
		return "Expected " + describeExpected(expected) + " but " + describeFound(found) + " found.";
	};
	function peg$parse(input, options) {
		options = options !== void 0 ? options : {};
		var peg$FAILED = {};
		var peg$source = options.grammarSource;
		var peg$startRuleFunctions = { pgn: peg$parsepgn };
		var peg$startRuleFunction = peg$parsepgn;
		var peg$c0 = "[";
		var peg$c1 = "\"";
		var peg$c2 = "]";
		var peg$c3 = ".";
		var peg$c4 = "O-O-O";
		var peg$c5 = "O-O";
		var peg$c6 = "0-0-0";
		var peg$c7 = "0-0";
		var peg$c8 = "$";
		var peg$c9 = "{";
		var peg$c10 = "}";
		var peg$c11 = ";";
		var peg$c12 = "(";
		var peg$c13 = ")";
		var peg$c14 = "1-0";
		var peg$c15 = "0-1";
		var peg$c16 = "1/2-1/2";
		var peg$c17 = "*";
		var peg$r0 = /^[a-zA-Z]/;
		var peg$r1 = /^[^"]/;
		var peg$r2 = /^[0-9]/;
		var peg$r3 = /^[.]/;
		var peg$r4 = /^[a-zA-Z1-8\-=]/;
		var peg$r5 = /^[+#]/;
		var peg$r6 = /^[!?]/;
		var peg$r7 = /^[^}]/;
		var peg$r8 = /^[^\r\n]/;
		var peg$r9 = /^[ \t\r\n]/;
		var peg$e0 = peg$otherExpectation("tag pair");
		var peg$e1 = peg$literalExpectation("[", false);
		var peg$e2 = peg$literalExpectation("\"", false);
		var peg$e3 = peg$literalExpectation("]", false);
		var peg$e4 = peg$otherExpectation("tag name");
		var peg$e5 = peg$classExpectation([["a", "z"], ["A", "Z"]], false, false);
		var peg$e6 = peg$otherExpectation("tag value");
		var peg$e7 = peg$classExpectation(["\""], true, false);
		var peg$e8 = peg$otherExpectation("move number");
		var peg$e9 = peg$classExpectation([["0", "9"]], false, false);
		var peg$e10 = peg$literalExpectation(".", false);
		var peg$e11 = peg$classExpectation(["."], false, false);
		var peg$e12 = peg$otherExpectation("standard algebraic notation");
		var peg$e13 = peg$literalExpectation("O-O-O", false);
		var peg$e14 = peg$literalExpectation("O-O", false);
		var peg$e15 = peg$literalExpectation("0-0-0", false);
		var peg$e16 = peg$literalExpectation("0-0", false);
		var peg$e17 = peg$classExpectation([
			["a", "z"],
			["A", "Z"],
			["1", "8"],
			"-",
			"="
		], false, false);
		var peg$e18 = peg$classExpectation(["+", "#"], false, false);
		var peg$e19 = peg$otherExpectation("suffix annotation");
		var peg$e20 = peg$classExpectation(["!", "?"], false, false);
		var peg$e21 = peg$otherExpectation("NAG");
		var peg$e22 = peg$literalExpectation("$", false);
		var peg$e23 = peg$otherExpectation("brace comment");
		var peg$e24 = peg$literalExpectation("{", false);
		var peg$e25 = peg$classExpectation(["}"], true, false);
		var peg$e26 = peg$literalExpectation("}", false);
		var peg$e27 = peg$otherExpectation("rest of line comment");
		var peg$e28 = peg$literalExpectation(";", false);
		var peg$e29 = peg$classExpectation(["\r", "\n"], true, false);
		var peg$e30 = peg$otherExpectation("variation");
		var peg$e31 = peg$literalExpectation("(", false);
		var peg$e32 = peg$literalExpectation(")", false);
		var peg$e33 = peg$otherExpectation("game termination marker");
		var peg$e34 = peg$literalExpectation("1-0", false);
		var peg$e35 = peg$literalExpectation("0-1", false);
		var peg$e36 = peg$literalExpectation("1/2-1/2", false);
		var peg$e37 = peg$literalExpectation("*", false);
		var peg$e38 = peg$otherExpectation("whitespace");
		var peg$e39 = peg$classExpectation([
			" ",
			"	",
			"\r",
			"\n"
		], false, false);
		var peg$f0 = function(headers, game) {
			return pgn(headers, game);
		};
		var peg$f1 = function(tagPairs) {
			return Object.fromEntries(tagPairs);
		};
		var peg$f2 = function(tagName, tagValue) {
			return [tagName, tagValue];
		};
		var peg$f3 = function(root, marker) {
			return {
				root,
				marker
			};
		};
		var peg$f4 = function(comment, moves) {
			return lineToTree(rootNode(comment), ...moves.flat());
		};
		var peg$f5 = function(san, suffix, nag, comment, variations) {
			return node(san, suffix, nag, comment, variations);
		};
		var peg$f6 = function(nag) {
			return nag;
		};
		var peg$f7 = function(comment) {
			return comment.replace(/[\r\n]+/g, " ");
		};
		var peg$f8 = function(comment) {
			return comment.trim();
		};
		var peg$f9 = function(line) {
			return line;
		};
		var peg$f10 = function(result, comment) {
			return {
				result,
				comment
			};
		};
		var peg$currPos = options.peg$currPos | 0;
		var peg$posDetailsCache = [{
			line: 1,
			column: 1
		}];
		var peg$maxFailPos = peg$currPos;
		var peg$maxFailExpected = options.peg$maxFailExpected || [];
		var peg$silentFails = options.peg$silentFails | 0;
		var peg$result;
		if (options.startRule) {
			if (!(options.startRule in peg$startRuleFunctions)) throw new Error("Can't start parsing from rule \"" + options.startRule + "\".");
			peg$startRuleFunction = peg$startRuleFunctions[options.startRule];
		}
		function peg$literalExpectation(text, ignoreCase) {
			return {
				type: "literal",
				text,
				ignoreCase
			};
		}
		function peg$classExpectation(parts, inverted, ignoreCase) {
			return {
				type: "class",
				parts,
				inverted,
				ignoreCase
			};
		}
		function peg$endExpectation() {
			return { type: "end" };
		}
		function peg$otherExpectation(description) {
			return {
				type: "other",
				description
			};
		}
		function peg$computePosDetails(pos) {
			var details = peg$posDetailsCache[pos];
			var p;
			if (details) return details;
			else {
				if (pos >= peg$posDetailsCache.length) p = peg$posDetailsCache.length - 1;
				else {
					p = pos;
					while (!peg$posDetailsCache[--p]);
				}
				details = peg$posDetailsCache[p];
				details = {
					line: details.line,
					column: details.column
				};
				while (p < pos) {
					if (input.charCodeAt(p) === 10) {
						details.line++;
						details.column = 1;
					} else details.column++;
					p++;
				}
				peg$posDetailsCache[pos] = details;
				return details;
			}
		}
		function peg$computeLocation(startPos, endPos, offset) {
			var startPosDetails = peg$computePosDetails(startPos);
			var endPosDetails = peg$computePosDetails(endPos);
			return {
				source: peg$source,
				start: {
					offset: startPos,
					line: startPosDetails.line,
					column: startPosDetails.column
				},
				end: {
					offset: endPos,
					line: endPosDetails.line,
					column: endPosDetails.column
				}
			};
		}
		function peg$fail(expected) {
			if (peg$currPos < peg$maxFailPos) return;
			if (peg$currPos > peg$maxFailPos) {
				peg$maxFailPos = peg$currPos;
				peg$maxFailExpected = [];
			}
			peg$maxFailExpected.push(expected);
		}
		function peg$buildStructuredError(expected, found, location) {
			return new peg$SyntaxError(peg$SyntaxError.buildMessage(expected, found), expected, found, location);
		}
		function peg$parsepgn() {
			var s0 = peg$currPos;
			s0 = peg$f0(peg$parsetagPairSection(), peg$parsemoveTextSection());
			return s0;
		}
		function peg$parsetagPairSection() {
			var s0 = peg$currPos, s1 = [], s2 = peg$parsetagPair();
			while (s2 !== peg$FAILED) {
				s1.push(s2);
				s2 = peg$parsetagPair();
			}
			s2 = peg$parse_();
			s0 = peg$f1(s1);
			return s0;
		}
		function peg$parsetagPair() {
			var s0, s2, s4, s6, s7, s8, s10;
			peg$silentFails++;
			s0 = peg$currPos;
			peg$parse_();
			if (input.charCodeAt(peg$currPos) === 91) {
				s2 = peg$c0;
				peg$currPos++;
			} else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e1);
			}
			if (s2 !== peg$FAILED) {
				peg$parse_();
				s4 = peg$parsetagName();
				if (s4 !== peg$FAILED) {
					peg$parse_();
					if (input.charCodeAt(peg$currPos) === 34) {
						s6 = peg$c1;
						peg$currPos++;
					} else {
						s6 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e2);
					}
					if (s6 !== peg$FAILED) {
						s7 = peg$parsetagValue();
						if (input.charCodeAt(peg$currPos) === 34) {
							s8 = peg$c1;
							peg$currPos++;
						} else {
							s8 = peg$FAILED;
							if (peg$silentFails === 0) peg$fail(peg$e2);
						}
						if (s8 !== peg$FAILED) {
							peg$parse_();
							if (input.charCodeAt(peg$currPos) === 93) {
								s10 = peg$c2;
								peg$currPos++;
							} else {
								s10 = peg$FAILED;
								if (peg$silentFails === 0) peg$fail(peg$e3);
							}
							if (s10 !== peg$FAILED) s0 = peg$f2(s4, s7);
							else {
								peg$currPos = s0;
								s0 = peg$FAILED;
							}
						} else {
							peg$currPos = s0;
							s0 = peg$FAILED;
						}
					} else {
						peg$currPos = s0;
						s0 = peg$FAILED;
					}
				} else {
					peg$currPos = s0;
					s0 = peg$FAILED;
				}
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				if (peg$silentFails === 0) peg$fail(peg$e0);
			}
			return s0;
		}
		function peg$parsetagName() {
			var s0, s1, s2;
			peg$silentFails++;
			s0 = peg$currPos;
			s1 = [];
			s2 = input.charAt(peg$currPos);
			if (peg$r0.test(s2)) peg$currPos++;
			else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e5);
			}
			if (s2 !== peg$FAILED) while (s2 !== peg$FAILED) {
				s1.push(s2);
				s2 = input.charAt(peg$currPos);
				if (peg$r0.test(s2)) peg$currPos++;
				else {
					s2 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e5);
				}
			}
			else s1 = peg$FAILED;
			if (s1 !== peg$FAILED) s0 = input.substring(s0, peg$currPos);
			else s0 = s1;
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e4);
			}
			return s0;
		}
		function peg$parsetagValue() {
			var s0, s1, s2;
			peg$silentFails++;
			s0 = peg$currPos;
			s1 = [];
			s2 = input.charAt(peg$currPos);
			if (peg$r1.test(s2)) peg$currPos++;
			else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e7);
			}
			while (s2 !== peg$FAILED) {
				s1.push(s2);
				s2 = input.charAt(peg$currPos);
				if (peg$r1.test(s2)) peg$currPos++;
				else {
					s2 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e7);
				}
			}
			s0 = input.substring(s0, peg$currPos);
			peg$silentFails--;
			s1 = peg$FAILED;
			if (peg$silentFails === 0) peg$fail(peg$e6);
			return s0;
		}
		function peg$parsemoveTextSection() {
			var s0 = peg$currPos, s1 = peg$parseline(), s3;
			peg$parse_();
			s3 = peg$parsegameTerminationMarker();
			if (s3 === peg$FAILED) s3 = null;
			peg$parse_();
			s0 = peg$f3(s1, s3);
			return s0;
		}
		function peg$parseline() {
			var s0 = peg$currPos, s1 = peg$parsecomment(), s2, s3;
			if (s1 === peg$FAILED) s1 = null;
			s2 = [];
			s3 = peg$parsemove();
			while (s3 !== peg$FAILED) {
				s2.push(s3);
				s3 = peg$parsemove();
			}
			s0 = peg$f4(s1, s2);
			return s0;
		}
		function peg$parsemove() {
			var s0 = peg$currPos, s4, s5, s6, s7, s8, s9, s10;
			peg$parse_();
			peg$parsemoveNumber();
			peg$parse_();
			s4 = peg$parsesan();
			if (s4 !== peg$FAILED) {
				s5 = peg$parsesuffixAnnotation();
				if (s5 === peg$FAILED) s5 = null;
				s6 = [];
				s7 = peg$parsenag();
				while (s7 !== peg$FAILED) {
					s6.push(s7);
					s7 = peg$parsenag();
				}
				s7 = peg$parse_();
				s8 = peg$parsecomment();
				if (s8 === peg$FAILED) s8 = null;
				s9 = [];
				s10 = peg$parsevariation();
				while (s10 !== peg$FAILED) {
					s9.push(s10);
					s10 = peg$parsevariation();
				}
				s0 = peg$f5(s4, s5, s6, s8, s9);
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			return s0;
		}
		function peg$parsemoveNumber() {
			var s0, s1, s2, s3, s4, s5;
			peg$silentFails++;
			s0 = peg$currPos;
			s1 = [];
			s2 = input.charAt(peg$currPos);
			if (peg$r2.test(s2)) peg$currPos++;
			else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e9);
			}
			while (s2 !== peg$FAILED) {
				s1.push(s2);
				s2 = input.charAt(peg$currPos);
				if (peg$r2.test(s2)) peg$currPos++;
				else {
					s2 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e9);
				}
			}
			if (input.charCodeAt(peg$currPos) === 46) {
				s2 = peg$c3;
				peg$currPos++;
			} else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e10);
			}
			if (s2 !== peg$FAILED) {
				s3 = peg$parse_();
				s4 = [];
				s5 = input.charAt(peg$currPos);
				if (peg$r3.test(s5)) peg$currPos++;
				else {
					s5 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e11);
				}
				while (s5 !== peg$FAILED) {
					s4.push(s5);
					s5 = input.charAt(peg$currPos);
					if (peg$r3.test(s5)) peg$currPos++;
					else {
						s5 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e11);
					}
				}
				s1 = [
					s1,
					s2,
					s3,
					s4
				];
				s0 = s1;
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e8);
			}
			return s0;
		}
		function peg$parsesan() {
			var s0, s1, s2, s3, s4, s5;
			peg$silentFails++;
			s0 = peg$currPos;
			s1 = peg$currPos;
			if (input.substr(peg$currPos, 5) === peg$c4) {
				s2 = peg$c4;
				peg$currPos += 5;
			} else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e13);
			}
			if (s2 === peg$FAILED) {
				if (input.substr(peg$currPos, 3) === peg$c5) {
					s2 = peg$c5;
					peg$currPos += 3;
				} else {
					s2 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e14);
				}
				if (s2 === peg$FAILED) {
					if (input.substr(peg$currPos, 5) === peg$c6) {
						s2 = peg$c6;
						peg$currPos += 5;
					} else {
						s2 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e15);
					}
					if (s2 === peg$FAILED) {
						if (input.substr(peg$currPos, 3) === peg$c7) {
							s2 = peg$c7;
							peg$currPos += 3;
						} else {
							s2 = peg$FAILED;
							if (peg$silentFails === 0) peg$fail(peg$e16);
						}
						if (s2 === peg$FAILED) {
							s2 = peg$currPos;
							s3 = input.charAt(peg$currPos);
							if (peg$r0.test(s3)) peg$currPos++;
							else {
								s3 = peg$FAILED;
								if (peg$silentFails === 0) peg$fail(peg$e5);
							}
							if (s3 !== peg$FAILED) {
								s4 = [];
								s5 = input.charAt(peg$currPos);
								if (peg$r4.test(s5)) peg$currPos++;
								else {
									s5 = peg$FAILED;
									if (peg$silentFails === 0) peg$fail(peg$e17);
								}
								if (s5 !== peg$FAILED) while (s5 !== peg$FAILED) {
									s4.push(s5);
									s5 = input.charAt(peg$currPos);
									if (peg$r4.test(s5)) peg$currPos++;
									else {
										s5 = peg$FAILED;
										if (peg$silentFails === 0) peg$fail(peg$e17);
									}
								}
								else s4 = peg$FAILED;
								if (s4 !== peg$FAILED) {
									s3 = [s3, s4];
									s2 = s3;
								} else {
									peg$currPos = s2;
									s2 = peg$FAILED;
								}
							} else {
								peg$currPos = s2;
								s2 = peg$FAILED;
							}
						}
					}
				}
			}
			if (s2 !== peg$FAILED) {
				s3 = input.charAt(peg$currPos);
				if (peg$r5.test(s3)) peg$currPos++;
				else {
					s3 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e18);
				}
				if (s3 === peg$FAILED) s3 = null;
				s2 = [s2, s3];
				s1 = s2;
			} else {
				peg$currPos = s1;
				s1 = peg$FAILED;
			}
			if (s1 !== peg$FAILED) s0 = input.substring(s0, peg$currPos);
			else s0 = s1;
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e12);
			}
			return s0;
		}
		function peg$parsesuffixAnnotation() {
			var s0, s1, s2;
			peg$silentFails++;
			s0 = peg$currPos;
			s1 = [];
			s2 = input.charAt(peg$currPos);
			if (peg$r6.test(s2)) peg$currPos++;
			else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e20);
			}
			while (s2 !== peg$FAILED) {
				s1.push(s2);
				if (s1.length >= 2) s2 = peg$FAILED;
				else {
					s2 = input.charAt(peg$currPos);
					if (peg$r6.test(s2)) peg$currPos++;
					else {
						s2 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e20);
					}
				}
			}
			if (s1.length < 1) {
				peg$currPos = s0;
				s0 = peg$FAILED;
			} else s0 = s1;
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e19);
			}
			return s0;
		}
		function peg$parsenag() {
			var s0, s2, s3, s4, s5;
			peg$silentFails++;
			s0 = peg$currPos;
			peg$parse_();
			if (input.charCodeAt(peg$currPos) === 36) {
				s2 = peg$c8;
				peg$currPos++;
			} else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e22);
			}
			if (s2 !== peg$FAILED) {
				s3 = peg$currPos;
				s4 = [];
				s5 = input.charAt(peg$currPos);
				if (peg$r2.test(s5)) peg$currPos++;
				else {
					s5 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e9);
				}
				if (s5 !== peg$FAILED) while (s5 !== peg$FAILED) {
					s4.push(s5);
					s5 = input.charAt(peg$currPos);
					if (peg$r2.test(s5)) peg$currPos++;
					else {
						s5 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e9);
					}
				}
				else s4 = peg$FAILED;
				if (s4 !== peg$FAILED) s3 = input.substring(s3, peg$currPos);
				else s3 = s4;
				if (s3 !== peg$FAILED) s0 = peg$f6(s3);
				else {
					peg$currPos = s0;
					s0 = peg$FAILED;
				}
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				if (peg$silentFails === 0) peg$fail(peg$e21);
			}
			return s0;
		}
		function peg$parsecomment() {
			var s0 = peg$parsebraceComment();
			if (s0 === peg$FAILED) s0 = peg$parserestOfLineComment();
			return s0;
		}
		function peg$parsebraceComment() {
			var s0, s1, s2, s3, s4;
			peg$silentFails++;
			s0 = peg$currPos;
			if (input.charCodeAt(peg$currPos) === 123) {
				s1 = peg$c9;
				peg$currPos++;
			} else {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e24);
			}
			if (s1 !== peg$FAILED) {
				s2 = peg$currPos;
				s3 = [];
				s4 = input.charAt(peg$currPos);
				if (peg$r7.test(s4)) peg$currPos++;
				else {
					s4 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e25);
				}
				while (s4 !== peg$FAILED) {
					s3.push(s4);
					s4 = input.charAt(peg$currPos);
					if (peg$r7.test(s4)) peg$currPos++;
					else {
						s4 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e25);
					}
				}
				s2 = input.substring(s2, peg$currPos);
				if (input.charCodeAt(peg$currPos) === 125) {
					s3 = peg$c10;
					peg$currPos++;
				} else {
					s3 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e26);
				}
				if (s3 !== peg$FAILED) s0 = peg$f7(s2);
				else {
					peg$currPos = s0;
					s0 = peg$FAILED;
				}
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e23);
			}
			return s0;
		}
		function peg$parserestOfLineComment() {
			var s0, s1, s2, s3, s4;
			peg$silentFails++;
			s0 = peg$currPos;
			if (input.charCodeAt(peg$currPos) === 59) {
				s1 = peg$c11;
				peg$currPos++;
			} else {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e28);
			}
			if (s1 !== peg$FAILED) {
				s2 = peg$currPos;
				s3 = [];
				s4 = input.charAt(peg$currPos);
				if (peg$r8.test(s4)) peg$currPos++;
				else {
					s4 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e29);
				}
				while (s4 !== peg$FAILED) {
					s3.push(s4);
					s4 = input.charAt(peg$currPos);
					if (peg$r8.test(s4)) peg$currPos++;
					else {
						s4 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e29);
					}
				}
				s2 = input.substring(s2, peg$currPos);
				s0 = peg$f8(s2);
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e27);
			}
			return s0;
		}
		function peg$parsevariation() {
			var s0, s2, s3, s5;
			peg$silentFails++;
			s0 = peg$currPos;
			peg$parse_();
			if (input.charCodeAt(peg$currPos) === 40) {
				s2 = peg$c12;
				peg$currPos++;
			} else {
				s2 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e31);
			}
			if (s2 !== peg$FAILED) {
				s3 = peg$parseline();
				if (s3 !== peg$FAILED) {
					peg$parse_();
					if (input.charCodeAt(peg$currPos) === 41) {
						s5 = peg$c13;
						peg$currPos++;
					} else {
						s5 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e32);
					}
					if (s5 !== peg$FAILED) s0 = peg$f9(s3);
					else {
						peg$currPos = s0;
						s0 = peg$FAILED;
					}
				} else {
					peg$currPos = s0;
					s0 = peg$FAILED;
				}
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				if (peg$silentFails === 0) peg$fail(peg$e30);
			}
			return s0;
		}
		function peg$parsegameTerminationMarker() {
			var s0, s1, s3;
			peg$silentFails++;
			s0 = peg$currPos;
			if (input.substr(peg$currPos, 3) === peg$c14) {
				s1 = peg$c14;
				peg$currPos += 3;
			} else {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e34);
			}
			if (s1 === peg$FAILED) {
				if (input.substr(peg$currPos, 3) === peg$c15) {
					s1 = peg$c15;
					peg$currPos += 3;
				} else {
					s1 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e35);
				}
				if (s1 === peg$FAILED) {
					if (input.substr(peg$currPos, 7) === peg$c16) {
						s1 = peg$c16;
						peg$currPos += 7;
					} else {
						s1 = peg$FAILED;
						if (peg$silentFails === 0) peg$fail(peg$e36);
					}
					if (s1 === peg$FAILED) {
						if (input.charCodeAt(peg$currPos) === 42) {
							s1 = peg$c17;
							peg$currPos++;
						} else {
							s1 = peg$FAILED;
							if (peg$silentFails === 0) peg$fail(peg$e37);
						}
					}
				}
			}
			if (s1 !== peg$FAILED) {
				peg$parse_();
				s3 = peg$parsecomment();
				if (s3 === peg$FAILED) s3 = null;
				s0 = peg$f10(s1, s3);
			} else {
				peg$currPos = s0;
				s0 = peg$FAILED;
			}
			peg$silentFails--;
			if (s0 === peg$FAILED) {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e33);
			}
			return s0;
		}
		function peg$parse_() {
			var s0, s1;
			peg$silentFails++;
			s0 = [];
			s1 = input.charAt(peg$currPos);
			if (peg$r9.test(s1)) peg$currPos++;
			else {
				s1 = peg$FAILED;
				if (peg$silentFails === 0) peg$fail(peg$e39);
			}
			while (s1 !== peg$FAILED) {
				s0.push(s1);
				s1 = input.charAt(peg$currPos);
				if (peg$r9.test(s1)) peg$currPos++;
				else {
					s1 = peg$FAILED;
					if (peg$silentFails === 0) peg$fail(peg$e39);
				}
			}
			peg$silentFails--;
			s1 = peg$FAILED;
			if (peg$silentFails === 0) peg$fail(peg$e38);
			return s0;
		}
		peg$result = peg$startRuleFunction();
		if (options.peg$library) return {
			peg$result,
			peg$currPos,
			peg$FAILED,
			peg$maxFailExpected,
			peg$maxFailPos
		};
		if (peg$result !== peg$FAILED && peg$currPos === input.length) return peg$result;
		else {
			if (peg$result !== peg$FAILED && peg$currPos < input.length) peg$fail(peg$endExpectation());
			throw peg$buildStructuredError(peg$maxFailExpected, peg$maxFailPos < input.length ? input.charAt(peg$maxFailPos) : null, peg$maxFailPos < input.length ? peg$computeLocation(peg$maxFailPos, peg$maxFailPos + 1) : peg$computeLocation(peg$maxFailPos, peg$maxFailPos));
		}
	}
	const MASK64 = 18446744073709551615n;
	function rotl(x, k) {
		return (x << k | x >> 64n - k) & 18446744073709551615n;
	}
	function wrappingMul(x, y) {
		return x * y & MASK64;
	}
	function xoroshiro128(state) {
		return function() {
			let s0 = BigInt(state & MASK64);
			let s1 = BigInt(state >> 64n & MASK64);
			const result = wrappingMul(rotl(wrappingMul(s0, 5n), 7n), 9n);
			s1 ^= s0;
			s0 = (rotl(s0, 24n) ^ s1 ^ s1 << 16n) & MASK64;
			s1 = rotl(s1, 37n);
			state = s1 << 64n | s0;
			return result;
		};
	}
	const rand = xoroshiro128(214711438343225530594246349426526445598n);
	const PIECE_KEYS = Array.from({ length: 2 }, () => Array.from({ length: 6 }, () => Array.from({ length: 128 }, () => rand())));
	const EP_KEYS = Array.from({ length: 8 }, () => rand());
	const CASTLING_KEYS = Array.from({ length: 16 }, () => rand());
	const SIDE_KEY = rand();
	const WHITE = "w";
	const BLACK = "b";
	const PAWN = "p";
	const KNIGHT = "n";
	const BISHOP = "b";
	const ROOK = "r";
	const QUEEN = "q";
	const KING = "k";
	const DEFAULT_POSITION = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
	var Move = class {
		color;
		from;
		to;
		piece;
		captured;
		promotion;
		/**
		* @deprecated This field is deprecated and will be removed in version 2.0.0.
		* Please use move descriptor functions instead: `isCapture`, `isPromotion`,
		* `isEnPassant`, `isKingsideCastle`, `isQueensideCastle`, `isCastle`, and
		* `isBigPawn`
		*/
		flags;
		san;
		lan;
		before;
		after;
		constructor(chess, internal) {
			const { color, piece, from, to, flags, captured, promotion } = internal;
			const fromAlgebraic = algebraic(from);
			const toAlgebraic = algebraic(to);
			this.color = color;
			this.piece = piece;
			this.from = fromAlgebraic;
			this.to = toAlgebraic;
			this.san = chess["_moveToSan"](internal, chess["_moves"]({ legal: true }));
			this.lan = fromAlgebraic + toAlgebraic;
			this.before = chess.fen();
			chess["_makeMove"](internal);
			this.after = chess.fen();
			chess["_undoMove"]();
			this.flags = "";
			for (const flag in BITS) if (BITS[flag] & flags) this.flags += FLAGS[flag];
			if (captured) this.captured = captured;
			if (promotion) {
				this.promotion = promotion;
				this.lan += promotion;
			}
		}
		isCapture() {
			return this.flags.indexOf(FLAGS["CAPTURE"]) > -1;
		}
		isPromotion() {
			return this.flags.indexOf(FLAGS["PROMOTION"]) > -1;
		}
		isEnPassant() {
			return this.flags.indexOf(FLAGS["EP_CAPTURE"]) > -1;
		}
		isKingsideCastle() {
			return this.flags.indexOf(FLAGS["KSIDE_CASTLE"]) > -1;
		}
		isQueensideCastle() {
			return this.flags.indexOf(FLAGS["QSIDE_CASTLE"]) > -1;
		}
		isBigPawn() {
			return this.flags.indexOf(FLAGS["BIG_PAWN"]) > -1;
		}
	};
	const EMPTY = -1;
	const FLAGS = {
		NORMAL: "n",
		CAPTURE: "c",
		BIG_PAWN: "b",
		EP_CAPTURE: "e",
		PROMOTION: "p",
		KSIDE_CASTLE: "k",
		QSIDE_CASTLE: "q",
		NULL_MOVE: "-"
	};
	const BITS = {
		NORMAL: 1,
		CAPTURE: 2,
		BIG_PAWN: 4,
		EP_CAPTURE: 8,
		PROMOTION: 16,
		KSIDE_CASTLE: 32,
		QSIDE_CASTLE: 64,
		NULL_MOVE: 128
	};
	const SEVEN_TAG_ROSTER = {
		Event: "?",
		Site: "?",
		Date: "????.??.??",
		Round: "?",
		White: "?",
		Black: "?",
		Result: "*"
	};
	/**
	* These nulls are placeholders to fix the order of tags (as they appear in PGN spec); null values will be
	* eliminated in getHeaders()
	*/
	const SUPLEMENTAL_TAGS = {
		WhiteTitle: null,
		BlackTitle: null,
		WhiteElo: null,
		BlackElo: null,
		WhiteUSCF: null,
		BlackUSCF: null,
		WhiteNA: null,
		BlackNA: null,
		WhiteType: null,
		BlackType: null,
		EventDate: null,
		EventSponsor: null,
		Section: null,
		Stage: null,
		Board: null,
		Opening: null,
		Variation: null,
		SubVariation: null,
		ECO: null,
		NIC: null,
		Time: null,
		UTCTime: null,
		UTCDate: null,
		TimeControl: null,
		SetUp: null,
		FEN: null,
		Termination: null,
		Annotator: null,
		Mode: null,
		PlyCount: null
	};
	const HEADER_TEMPLATE = {
		...SEVEN_TAG_ROSTER,
		...SUPLEMENTAL_TAGS
	};
	const Ox88 = {
		a8: 0,
		b8: 1,
		c8: 2,
		d8: 3,
		e8: 4,
		f8: 5,
		g8: 6,
		h8: 7,
		a7: 16,
		b7: 17,
		c7: 18,
		d7: 19,
		e7: 20,
		f7: 21,
		g7: 22,
		h7: 23,
		a6: 32,
		b6: 33,
		c6: 34,
		d6: 35,
		e6: 36,
		f6: 37,
		g6: 38,
		h6: 39,
		a5: 48,
		b5: 49,
		c5: 50,
		d5: 51,
		e5: 52,
		f5: 53,
		g5: 54,
		h5: 55,
		a4: 64,
		b4: 65,
		c4: 66,
		d4: 67,
		e4: 68,
		f4: 69,
		g4: 70,
		h4: 71,
		a3: 80,
		b3: 81,
		c3: 82,
		d3: 83,
		e3: 84,
		f3: 85,
		g3: 86,
		h3: 87,
		a2: 96,
		b2: 97,
		c2: 98,
		d2: 99,
		e2: 100,
		f2: 101,
		g2: 102,
		h2: 103,
		a1: 112,
		b1: 113,
		c1: 114,
		d1: 115,
		e1: 116,
		f1: 117,
		g1: 118,
		h1: 119
	};
	const PAWN_OFFSETS = {
		b: [
			16,
			32,
			17,
			15
		],
		w: [
			-16,
			-32,
			-17,
			-15
		]
	};
	const PIECE_OFFSETS = {
		n: [
			-18,
			-33,
			-31,
			-14,
			18,
			33,
			31,
			14
		],
		b: [
			-17,
			-15,
			17,
			15
		],
		r: [
			-16,
			1,
			16,
			-1
		],
		q: [
			-17,
			-16,
			-15,
			1,
			17,
			16,
			15,
			-1
		],
		k: [
			-17,
			-16,
			-15,
			1,
			17,
			16,
			15,
			-1
		]
	};
	const ATTACKS = [
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		24,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		2,
		24,
		2,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		2,
		53,
		56,
		53,
		2,
		0,
		0,
		0,
		0,
		0,
		0,
		24,
		24,
		24,
		24,
		24,
		24,
		56,
		0,
		56,
		24,
		24,
		24,
		24,
		24,
		24,
		0,
		0,
		0,
		0,
		0,
		0,
		2,
		53,
		56,
		53,
		2,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		2,
		24,
		2,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		24,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		0,
		0,
		20,
		0,
		0,
		20,
		0,
		0,
		0,
		0,
		0,
		0,
		24,
		0,
		0,
		0,
		0,
		0,
		0,
		20
	];
	const RAYS = [
		17,
		0,
		0,
		0,
		0,
		0,
		0,
		16,
		0,
		0,
		0,
		0,
		0,
		0,
		15,
		0,
		0,
		17,
		0,
		0,
		0,
		0,
		0,
		16,
		0,
		0,
		0,
		0,
		0,
		15,
		0,
		0,
		0,
		0,
		17,
		0,
		0,
		0,
		0,
		16,
		0,
		0,
		0,
		0,
		15,
		0,
		0,
		0,
		0,
		0,
		0,
		17,
		0,
		0,
		0,
		16,
		0,
		0,
		0,
		15,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		17,
		0,
		0,
		16,
		0,
		0,
		15,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		17,
		0,
		16,
		0,
		15,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		17,
		16,
		15,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		0,
		-1,
		-1,
		-1,
		-1,
		-1,
		-1,
		-1,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		-15,
		-16,
		-17,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		-15,
		0,
		-16,
		0,
		-17,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		-15,
		0,
		0,
		-16,
		0,
		0,
		-17,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		-15,
		0,
		0,
		0,
		-16,
		0,
		0,
		0,
		-17,
		0,
		0,
		0,
		0,
		0,
		0,
		-15,
		0,
		0,
		0,
		0,
		-16,
		0,
		0,
		0,
		0,
		-17,
		0,
		0,
		0,
		0,
		-15,
		0,
		0,
		0,
		0,
		0,
		-16,
		0,
		0,
		0,
		0,
		0,
		-17,
		0,
		0,
		-15,
		0,
		0,
		0,
		0,
		0,
		0,
		-16,
		0,
		0,
		0,
		0,
		0,
		0,
		-17
	];
	const PIECE_MASKS = {
		p: 1,
		n: 2,
		b: 4,
		r: 8,
		q: 16,
		k: 32
	};
	const SYMBOLS = "pnbrqkPNBRQK";
	const PROMOTIONS = [
		KNIGHT,
		BISHOP,
		ROOK,
		QUEEN
	];
	const RANK_1 = 7;
	const RANK_2 = 6;
	const RANK_7 = 1;
	const RANK_8 = 0;
	const SIDES = {
		[KING]: BITS.KSIDE_CASTLE,
		[QUEEN]: BITS.QSIDE_CASTLE
	};
	const ROOKS = {
		w: [{
			square: Ox88.a1,
			flag: BITS.QSIDE_CASTLE
		}, {
			square: Ox88.h1,
			flag: BITS.KSIDE_CASTLE
		}],
		b: [{
			square: Ox88.a8,
			flag: BITS.QSIDE_CASTLE
		}, {
			square: Ox88.h8,
			flag: BITS.KSIDE_CASTLE
		}]
	};
	const SECOND_RANK = {
		b: RANK_7,
		w: RANK_2
	};
	const SAN_NULLMOVE = "--";
	function rank(square) {
		return square >> 4;
	}
	function file(square) {
		return square & 15;
	}
	function isDigit(c) {
		return "0123456789".indexOf(c) !== -1;
	}
	function algebraic(square) {
		const f = file(square);
		const r = rank(square);
		return "abcdefgh".substring(f, f + 1) + "87654321".substring(r, r + 1);
	}
	function swapColor(color) {
		return color === WHITE ? BLACK : WHITE;
	}
	function validateFen(fen) {
		const tokens = fen.split(/\s+/);
		if (tokens.length !== 6) return {
			ok: false,
			error: "Invalid FEN: must contain six space-delimited fields"
		};
		const moveNumber = parseInt(tokens[5], 10);
		if (isNaN(moveNumber) || moveNumber <= 0) return {
			ok: false,
			error: "Invalid FEN: move number must be a positive integer"
		};
		const halfMoves = parseInt(tokens[4], 10);
		if (isNaN(halfMoves) || halfMoves < 0) return {
			ok: false,
			error: "Invalid FEN: half move counter number must be a non-negative integer"
		};
		if (!/^(-|[abcdefgh][36])$/.test(tokens[3])) return {
			ok: false,
			error: "Invalid FEN: en-passant square is invalid"
		};
		if (/[^kKqQ-]/.test(tokens[2])) return {
			ok: false,
			error: "Invalid FEN: castling availability is invalid"
		};
		if (!/^(w|b)$/.test(tokens[1])) return {
			ok: false,
			error: "Invalid FEN: side-to-move is invalid"
		};
		const rows = tokens[0].split("/");
		if (rows.length !== 8) return {
			ok: false,
			error: "Invalid FEN: piece data does not contain 8 '/'-delimited rows"
		};
		for (let i = 0; i < rows.length; i++) {
			let sumFields = 0;
			let previousWasNumber = false;
			for (let k = 0; k < rows[i].length; k++) if (isDigit(rows[i][k])) {
				if (previousWasNumber) return {
					ok: false,
					error: "Invalid FEN: piece data is invalid (consecutive number)"
				};
				sumFields += parseInt(rows[i][k], 10);
				previousWasNumber = true;
			} else {
				if (!/^[prnbqkPRNBQK]$/.test(rows[i][k])) return {
					ok: false,
					error: "Invalid FEN: piece data is invalid (invalid piece)"
				};
				sumFields += 1;
				previousWasNumber = false;
			}
			if (sumFields !== 8) return {
				ok: false,
				error: "Invalid FEN: piece data is invalid (too many squares in rank)"
			};
		}
		if (tokens[3][1] == "3" && tokens[1] == "w" || tokens[3][1] == "6" && tokens[1] == "b") return {
			ok: false,
			error: "Invalid FEN: illegal en-passant square"
		};
		for (const { color, regex } of [{
			color: "white",
			regex: /K/g
		}, {
			color: "black",
			regex: /k/g
		}]) {
			if (!regex.test(tokens[0])) return {
				ok: false,
				error: `Invalid FEN: missing ${color} king`
			};
			if ((tokens[0].match(regex) || []).length > 1) return {
				ok: false,
				error: `Invalid FEN: too many ${color} kings`
			};
		}
		if (Array.from(rows[0] + rows[7]).some((char) => char.toUpperCase() === "P")) return {
			ok: false,
			error: "Invalid FEN: some pawns are on the edge rows"
		};
		return { ok: true };
	}
	function getDisambiguator(move, moves) {
		const from = move.from;
		const to = move.to;
		const piece = move.piece;
		let ambiguities = 0;
		let sameRank = 0;
		let sameFile = 0;
		for (let i = 0, len = moves.length; i < len; i++) {
			const ambigFrom = moves[i].from;
			const ambigTo = moves[i].to;
			if (piece === moves[i].piece && from !== ambigFrom && to === ambigTo) {
				ambiguities++;
				if (rank(from) === rank(ambigFrom)) sameRank++;
				if (file(from) === file(ambigFrom)) sameFile++;
			}
		}
		if (ambiguities > 0) {
			if (sameRank > 0 && sameFile > 0) return algebraic(from);
			else if (sameFile > 0) return algebraic(from).charAt(1);
			else return algebraic(from).charAt(0);
		}
		return "";
	}
	function addMove(moves, color, from, to, piece, captured = void 0, flags = BITS.NORMAL) {
		const r = rank(to);
		if (piece === PAWN && (r === RANK_1 || r === RANK_8)) for (let i = 0; i < PROMOTIONS.length; i++) {
			const promotion = PROMOTIONS[i];
			moves.push({
				color,
				from,
				to,
				piece,
				captured,
				promotion,
				flags: flags | BITS.PROMOTION
			});
		}
		else moves.push({
			color,
			from,
			to,
			piece,
			captured,
			flags
		});
	}
	function inferPieceType(san) {
		let pieceType = san.charAt(0);
		if (pieceType >= "a" && pieceType <= "h") {
			if (san.match(/[a-h]\d.*[a-h]\d/)) return;
			return PAWN;
		}
		pieceType = pieceType.toLowerCase();
		if (pieceType === "o") return KING;
		return pieceType;
	}
	function strippedSan(move) {
		return move.replace(/=/, "").replace(/[+#]?[?!]*$/, "");
	}
	var Chess = class {
		_board = new Array(128);
		_turn = WHITE;
		_header = {};
		_kings = {
			w: EMPTY,
			b: EMPTY
		};
		_epSquare = -1;
		_halfMoves = 0;
		_moveNumber = 0;
		_history = [];
		_comments = {};
		_castling = {
			w: 0,
			b: 0
		};
		_hash = 0n;
		_positionCount = /* @__PURE__ */ new Map();
		constructor(fen = DEFAULT_POSITION, { skipValidation = false } = {}) {
			this.load(fen, { skipValidation });
		}
		clear({ preserveHeaders = false } = {}) {
			this._board = new Array(128);
			this._kings = {
				w: EMPTY,
				b: EMPTY
			};
			this._turn = WHITE;
			this._castling = {
				w: 0,
				b: 0
			};
			this._epSquare = EMPTY;
			this._halfMoves = 0;
			this._moveNumber = 1;
			this._history = [];
			this._comments = {};
			this._header = preserveHeaders ? this._header : { ...HEADER_TEMPLATE };
			this._hash = this._computeHash();
			this._positionCount = /* @__PURE__ */ new Map();
			this._header["SetUp"] = null;
			this._header["FEN"] = null;
		}
		load(fen, { skipValidation = false, preserveHeaders = false } = {}) {
			let tokens = fen.split(/\s+/);
			if (tokens.length >= 2 && tokens.length < 6) fen = tokens.concat([
				"-",
				"-",
				"0",
				"1"
			].slice(-(6 - tokens.length))).join(" ");
			tokens = fen.split(/\s+/);
			if (!skipValidation) {
				const { ok, error } = validateFen(fen);
				if (!ok) throw new Error(error);
			}
			const position = tokens[0];
			let square = 0;
			this.clear({ preserveHeaders });
			for (let i = 0; i < position.length; i++) {
				const piece = position.charAt(i);
				if (piece === "/") square += 8;
				else if (isDigit(piece)) square += parseInt(piece, 10);
				else {
					const color = piece < "a" ? WHITE : BLACK;
					this._put({
						type: piece.toLowerCase(),
						color
					}, algebraic(square));
					square++;
				}
			}
			this._turn = tokens[1];
			if (tokens[2].indexOf("K") > -1) this._castling.w |= BITS.KSIDE_CASTLE;
			if (tokens[2].indexOf("Q") > -1) this._castling.w |= BITS.QSIDE_CASTLE;
			if (tokens[2].indexOf("k") > -1) this._castling.b |= BITS.KSIDE_CASTLE;
			if (tokens[2].indexOf("q") > -1) this._castling.b |= BITS.QSIDE_CASTLE;
			this._epSquare = tokens[3] === "-" ? EMPTY : Ox88[tokens[3]];
			this._halfMoves = parseInt(tokens[4], 10);
			this._moveNumber = parseInt(tokens[5], 10);
			this._hash = this._computeHash();
			this._updateSetup(fen);
			this._incPositionCount();
		}
		fen({ forceEnpassantSquare = false } = {}) {
			let empty = 0;
			let fen = "";
			for (let i = Ox88.a8; i <= Ox88.h1; i++) {
				if (this._board[i]) {
					if (empty > 0) {
						fen += empty;
						empty = 0;
					}
					const { color, type: piece } = this._board[i];
					fen += color === WHITE ? piece.toUpperCase() : piece.toLowerCase();
				} else empty++;
				if (i + 1 & 136) {
					if (empty > 0) fen += empty;
					if (i !== Ox88.h1) fen += "/";
					empty = 0;
					i += 8;
				}
			}
			let castling = "";
			if (this._castling[WHITE] & BITS.KSIDE_CASTLE) castling += "K";
			if (this._castling[WHITE] & BITS.QSIDE_CASTLE) castling += "Q";
			if (this._castling[BLACK] & BITS.KSIDE_CASTLE) castling += "k";
			if (this._castling[BLACK] & BITS.QSIDE_CASTLE) castling += "q";
			castling = castling || "-";
			let epSquare = "-";
			if (this._epSquare !== EMPTY) {
				if (forceEnpassantSquare) epSquare = algebraic(this._epSquare);
				else {
					const bigPawnSquare = this._epSquare + (this._turn === WHITE ? 16 : -16);
					const squares = [bigPawnSquare + 1, bigPawnSquare - 1];
					for (const square of squares) {
						if (square & 136) continue;
						const color = this._turn;
						if (this._board[square]?.color === color && this._board[square]?.type === PAWN) {
							this._makeMove({
								color,
								from: square,
								to: this._epSquare,
								piece: PAWN,
								captured: PAWN,
								flags: BITS.EP_CAPTURE
							});
							const isLegal = !this._isKingAttacked(color);
							this._undoMove();
							if (isLegal) {
								epSquare = algebraic(this._epSquare);
								break;
							}
						}
					}
				}
			}
			return [
				fen,
				this._turn,
				castling,
				epSquare,
				this._halfMoves,
				this._moveNumber
			].join(" ");
		}
		_pieceKey(i) {
			if (!this._board[i]) return 0n;
			const { color, type } = this._board[i];
			const colorIndex = {
				w: 0,
				b: 1
			}[color];
			const typeIndex = {
				p: 0,
				n: 1,
				b: 2,
				r: 3,
				q: 4,
				k: 5
			}[type];
			return PIECE_KEYS[colorIndex][typeIndex][i];
		}
		_epKey() {
			return this._epSquare === EMPTY ? 0n : EP_KEYS[this._epSquare & 7];
		}
		_castlingKey() {
			const index = this._castling.w >> 5 | this._castling.b >> 3;
			return CASTLING_KEYS[index];
		}
		_computeHash() {
			let hash = 0n;
			for (let i = Ox88.a8; i <= Ox88.h1; i++) {
				if (i & 136) {
					i += 7;
					continue;
				}
				if (this._board[i]) hash ^= this._pieceKey(i);
			}
			hash ^= this._epKey();
			hash ^= this._castlingKey();
			if (this._turn === "b") hash ^= SIDE_KEY;
			return hash;
		}
		_updateSetup(fen) {
			if (this._history.length > 0) return;
			if (fen !== DEFAULT_POSITION) {
				this._header["SetUp"] = "1";
				this._header["FEN"] = fen;
			} else {
				this._header["SetUp"] = null;
				this._header["FEN"] = null;
			}
		}
		reset() {
			this.load(DEFAULT_POSITION);
		}
		get(square) {
			return this._board[Ox88[square]];
		}
		findPiece(piece) {
			const squares = [];
			for (let i = Ox88.a8; i <= Ox88.h1; i++) {
				if (i & 136) {
					i += 7;
					continue;
				}
				if (!this._board[i] || this._board[i]?.color !== piece.color) continue;
				if (this._board[i].color === piece.color && this._board[i].type === piece.type) squares.push(algebraic(i));
			}
			return squares;
		}
		put({ type, color }, square) {
			if (this._put({
				type,
				color
			}, square)) {
				this._updateCastlingRights();
				this._updateEnPassantSquare();
				this._updateSetup(this.fen());
				return true;
			}
			return false;
		}
		_set(sq, piece) {
			this._hash ^= this._pieceKey(sq);
			this._board[sq] = piece;
			this._hash ^= this._pieceKey(sq);
		}
		_put({ type, color }, square) {
			if (SYMBOLS.indexOf(type.toLowerCase()) === -1) return false;
			if (!(square in Ox88)) return false;
			const sq = Ox88[square];
			if (type == KING && !(this._kings[color] == EMPTY || this._kings[color] == sq)) return false;
			const currentPieceOnSquare = this._board[sq];
			if (currentPieceOnSquare && currentPieceOnSquare.type === KING) this._kings[currentPieceOnSquare.color] = EMPTY;
			this._set(sq, {
				type,
				color
			});
			if (type === KING) this._kings[color] = sq;
			return true;
		}
		_clear(sq) {
			this._hash ^= this._pieceKey(sq);
			delete this._board[sq];
		}
		remove(square) {
			const piece = this.get(square);
			this._clear(Ox88[square]);
			if (piece && piece.type === KING) this._kings[piece.color] = EMPTY;
			this._updateCastlingRights();
			this._updateEnPassantSquare();
			this._updateSetup(this.fen());
			return piece;
		}
		_updateCastlingRights() {
			this._hash ^= this._castlingKey();
			const whiteKingInPlace = this._board[Ox88.e1]?.type === KING && this._board[Ox88.e1]?.color === WHITE;
			const blackKingInPlace = this._board[Ox88.e8]?.type === KING && this._board[Ox88.e8]?.color === BLACK;
			if (!whiteKingInPlace || this._board[Ox88.a1]?.type !== ROOK || this._board[Ox88.a1]?.color !== WHITE) this._castling.w &= -65;
			if (!whiteKingInPlace || this._board[Ox88.h1]?.type !== ROOK || this._board[Ox88.h1]?.color !== WHITE) this._castling.w &= -33;
			if (!blackKingInPlace || this._board[Ox88.a8]?.type !== ROOK || this._board[Ox88.a8]?.color !== BLACK) this._castling.b &= -65;
			if (!blackKingInPlace || this._board[Ox88.h8]?.type !== ROOK || this._board[Ox88.h8]?.color !== BLACK) this._castling.b &= -33;
			this._hash ^= this._castlingKey();
		}
		_updateEnPassantSquare() {
			if (this._epSquare === EMPTY) return;
			const startSquare = this._epSquare + (this._turn === WHITE ? -16 : 16);
			const currentSquare = this._epSquare + (this._turn === WHITE ? 16 : -16);
			const attackers = [currentSquare + 1, currentSquare - 1];
			if (this._board[startSquare] !== null || this._board[this._epSquare] !== null || this._board[currentSquare]?.color !== swapColor(this._turn) || this._board[currentSquare]?.type !== PAWN) {
				this._hash ^= this._epKey();
				this._epSquare = EMPTY;
				return;
			}
			const canCapture = (square) => !(square & 136) && this._board[square]?.color === this._turn && this._board[square]?.type === PAWN;
			if (!attackers.some(canCapture)) {
				this._hash ^= this._epKey();
				this._epSquare = EMPTY;
			}
		}
		_attacked(color, square, verbose) {
			const attackers = [];
			for (let i = Ox88.a8; i <= Ox88.h1; i++) {
				if (i & 136) {
					i += 7;
					continue;
				}
				if (this._board[i] === void 0 || this._board[i].color !== color) continue;
				const piece = this._board[i];
				const difference = i - square;
				if (difference === 0) continue;
				const index = difference + 119;
				if (ATTACKS[index] & PIECE_MASKS[piece.type]) {
					if (piece.type === PAWN) {
						if (difference > 0 && piece.color === WHITE || difference <= 0 && piece.color === BLACK) {
							if (!verbose) return true;
							else attackers.push(algebraic(i));
						}
						continue;
					}
					if (piece.type === "n" || piece.type === "k") {
						if (!verbose) return true;
						else {
							attackers.push(algebraic(i));
							continue;
						}
					}
					const offset = RAYS[index];
					let j = i + offset;
					let blocked = false;
					while (j !== square) {
						if (this._board[j] != null) {
							blocked = true;
							break;
						}
						j += offset;
					}
					if (!blocked) {
						if (!verbose) return true;
						else {
							attackers.push(algebraic(i));
							continue;
						}
					}
				}
			}
			if (verbose) return attackers;
			else return false;
		}
		attackers(square, attackedBy) {
			if (!attackedBy) return this._attacked(this._turn, Ox88[square], true);
			else return this._attacked(attackedBy, Ox88[square], true);
		}
		_isKingAttacked(color) {
			const square = this._kings[color];
			return square === -1 ? false : this._attacked(swapColor(color), square);
		}
		hash() {
			return this._hash.toString(16);
		}
		isAttacked(square, attackedBy) {
			return this._attacked(attackedBy, Ox88[square]);
		}
		isCheck() {
			return this._isKingAttacked(this._turn);
		}
		inCheck() {
			return this.isCheck();
		}
		isCheckmate() {
			return this.isCheck() && this._moves().length === 0;
		}
		isStalemate() {
			return !this.isCheck() && this._moves().length === 0;
		}
		isInsufficientMaterial() {
			const pieces = {
				b: 0,
				n: 0,
				r: 0,
				q: 0,
				k: 0,
				p: 0
			};
			const bishops = [];
			let numPieces = 0;
			let squareColor = 0;
			for (let i = Ox88.a8; i <= Ox88.h1; i++) {
				squareColor = (squareColor + 1) % 2;
				if (i & 136) {
					i += 7;
					continue;
				}
				const piece = this._board[i];
				if (piece) {
					pieces[piece.type] = piece.type in pieces ? pieces[piece.type] + 1 : 1;
					if (piece.type === BISHOP) bishops.push(squareColor);
					numPieces++;
				}
			}
			if (numPieces === 2) return true;
			else if (numPieces === 3 && (pieces[BISHOP] === 1 || pieces[KNIGHT] === 1)) return true;
			else if (numPieces === pieces[BISHOP] + 2) {
				let sum = 0;
				const len = bishops.length;
				for (let i = 0; i < len; i++) sum += bishops[i];
				if (sum === 0 || sum === len) return true;
			}
			return false;
		}
		isThreefoldRepetition() {
			return this._getPositionCount(this._hash) >= 3;
		}
		isDrawByFiftyMoves() {
			return this._halfMoves >= 100;
		}
		isDraw() {
			return this.isDrawByFiftyMoves() || this.isStalemate() || this.isInsufficientMaterial() || this.isThreefoldRepetition();
		}
		isGameOver() {
			return this.isCheckmate() || this.isDraw();
		}
		moves({ verbose = false, square = void 0, piece = void 0 } = {}) {
			const moves = this._moves({
				square,
				piece
			});
			if (verbose) return moves.map((move) => new Move(this, move));
			else return moves.map((move) => this._moveToSan(move, moves));
		}
		_moves({ legal = true, piece = void 0, square = void 0 } = {}) {
			const forSquare = square ? square.toLowerCase() : void 0;
			const forPiece = piece?.toLowerCase();
			const moves = [];
			const us = this._turn;
			const them = swapColor(us);
			let firstSquare = Ox88.a8;
			let lastSquare = Ox88.h1;
			let singleSquare = false;
			if (forSquare) {
				if (!(forSquare in Ox88)) return [];
				else {
					firstSquare = lastSquare = Ox88[forSquare];
					singleSquare = true;
				}
			}
			for (let from = firstSquare; from <= lastSquare; from++) {
				if (from & 136) {
					from += 7;
					continue;
				}
				if (!this._board[from] || this._board[from].color === them) continue;
				const { type } = this._board[from];
				let to;
				if (type === PAWN) {
					if (forPiece && forPiece !== type) continue;
					to = from + PAWN_OFFSETS[us][0];
					if (!this._board[to]) {
						addMove(moves, us, from, to, PAWN);
						to = from + PAWN_OFFSETS[us][1];
						if (SECOND_RANK[us] === rank(from) && !this._board[to]) addMove(moves, us, from, to, PAWN, void 0, BITS.BIG_PAWN);
					}
					for (let j = 2; j < 4; j++) {
						to = from + PAWN_OFFSETS[us][j];
						if (to & 136) continue;
						if (this._board[to]?.color === them) addMove(moves, us, from, to, PAWN, this._board[to].type, BITS.CAPTURE);
						else if (to === this._epSquare) addMove(moves, us, from, to, PAWN, PAWN, BITS.EP_CAPTURE);
					}
				} else {
					if (forPiece && forPiece !== type) continue;
					for (let j = 0, len = PIECE_OFFSETS[type].length; j < len; j++) {
						const offset = PIECE_OFFSETS[type][j];
						to = from;
						while (true) {
							to += offset;
							if (to & 136) break;
							if (!this._board[to]) addMove(moves, us, from, to, type);
							else {
								if (this._board[to].color === us) break;
								addMove(moves, us, from, to, type, this._board[to].type, BITS.CAPTURE);
								break;
							}
							if (type === KNIGHT || type === KING) break;
						}
					}
				}
			}
			if (forPiece === void 0 || forPiece === KING) {
				if (!singleSquare || lastSquare === this._kings[us]) {
					if (this._castling[us] & BITS.KSIDE_CASTLE) {
						const castlingFrom = this._kings[us];
						const castlingTo = castlingFrom + 2;
						if (!this._board[castlingFrom + 1] && !this._board[castlingTo] && !this._attacked(them, this._kings[us]) && !this._attacked(them, castlingFrom + 1) && !this._attacked(them, castlingTo)) addMove(moves, us, this._kings[us], castlingTo, KING, void 0, BITS.KSIDE_CASTLE);
					}
					if (this._castling[us] & BITS.QSIDE_CASTLE) {
						const castlingFrom = this._kings[us];
						const castlingTo = castlingFrom - 2;
						if (!this._board[castlingFrom - 1] && !this._board[castlingFrom - 2] && !this._board[castlingFrom - 3] && !this._attacked(them, this._kings[us]) && !this._attacked(them, castlingFrom - 1) && !this._attacked(them, castlingTo)) addMove(moves, us, this._kings[us], castlingTo, KING, void 0, BITS.QSIDE_CASTLE);
					}
				}
			}
			if (!legal || this._kings[us] === -1) return moves;
			const legalMoves = [];
			for (let i = 0, len = moves.length; i < len; i++) {
				this._makeMove(moves[i]);
				if (!this._isKingAttacked(us)) legalMoves.push(moves[i]);
				this._undoMove();
			}
			return legalMoves;
		}
		move(move, { strict = false } = {}) {
			let moveObj = null;
			if (typeof move === "string") moveObj = this._moveFromSan(move, strict);
			else if (move === null) moveObj = this._moveFromSan(SAN_NULLMOVE, strict);
			else if (typeof move === "object") {
				const moves = this._moves();
				for (let i = 0, len = moves.length; i < len; i++) if (move.from === algebraic(moves[i].from) && move.to === algebraic(moves[i].to) && (!("promotion" in moves[i]) || move.promotion === moves[i].promotion)) {
					moveObj = moves[i];
					break;
				}
			}
			if (!moveObj) {
				if (typeof move === "string") throw new Error(`Invalid move: ${move}`);
				else throw new Error(`Invalid move: ${JSON.stringify(move)}`);
			}
			if (this.isCheck() && moveObj.flags & BITS.NULL_MOVE) throw new Error("Null move not allowed when in check");
			const prettyMove = new Move(this, moveObj);
			this._makeMove(moveObj);
			this._incPositionCount();
			return prettyMove;
		}
		_push(move) {
			this._history.push({
				move,
				kings: {
					b: this._kings.b,
					w: this._kings.w
				},
				turn: this._turn,
				castling: {
					b: this._castling.b,
					w: this._castling.w
				},
				epSquare: this._epSquare,
				halfMoves: this._halfMoves,
				moveNumber: this._moveNumber
			});
		}
		_movePiece(from, to) {
			this._hash ^= this._pieceKey(from);
			this._board[to] = this._board[from];
			delete this._board[from];
			this._hash ^= this._pieceKey(to);
		}
		_makeMove(move) {
			const us = this._turn;
			const them = swapColor(us);
			this._push(move);
			if (move.flags & BITS.NULL_MOVE) {
				if (us === BLACK) this._moveNumber++;
				this._halfMoves++;
				this._turn = them;
				this._epSquare = EMPTY;
				return;
			}
			this._hash ^= this._epKey();
			this._hash ^= this._castlingKey();
			if (move.captured) this._hash ^= this._pieceKey(move.to);
			this._movePiece(move.from, move.to);
			if (move.flags & BITS.EP_CAPTURE) {
				if (this._turn === BLACK) this._clear(move.to - 16);
				else this._clear(move.to + 16);
			}
			if (move.promotion) {
				this._clear(move.to);
				this._set(move.to, {
					type: move.promotion,
					color: us
				});
			}
			if (this._board[move.to].type === KING) {
				this._kings[us] = move.to;
				if (move.flags & BITS.KSIDE_CASTLE) {
					const castlingTo = move.to - 1;
					const castlingFrom = move.to + 1;
					this._movePiece(castlingFrom, castlingTo);
				} else if (move.flags & BITS.QSIDE_CASTLE) {
					const castlingTo = move.to + 1;
					const castlingFrom = move.to - 2;
					this._movePiece(castlingFrom, castlingTo);
				}
				this._castling[us] = 0;
			}
			if (this._castling[us]) {
				for (let i = 0, len = ROOKS[us].length; i < len; i++) if (move.from === ROOKS[us][i].square && this._castling[us] & ROOKS[us][i].flag) {
					this._castling[us] ^= ROOKS[us][i].flag;
					break;
				}
			}
			if (this._castling[them]) {
				for (let i = 0, len = ROOKS[them].length; i < len; i++) if (move.to === ROOKS[them][i].square && this._castling[them] & ROOKS[them][i].flag) {
					this._castling[them] ^= ROOKS[them][i].flag;
					break;
				}
			}
			this._hash ^= this._castlingKey();
			if (move.flags & BITS.BIG_PAWN) {
				let epSquare;
				if (us === BLACK) epSquare = move.to - 16;
				else epSquare = move.to + 16;
				if (!(move.to - 1 & 136) && this._board[move.to - 1]?.type === PAWN && this._board[move.to - 1]?.color === them || !(move.to + 1 & 136) && this._board[move.to + 1]?.type === PAWN && this._board[move.to + 1]?.color === them) {
					this._epSquare = epSquare;
					this._hash ^= this._epKey();
				} else this._epSquare = EMPTY;
			} else this._epSquare = EMPTY;
			if (move.piece === PAWN) this._halfMoves = 0;
			else if (move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) this._halfMoves = 0;
			else this._halfMoves++;
			if (us === BLACK) this._moveNumber++;
			this._turn = them;
			this._hash ^= SIDE_KEY;
		}
		undo() {
			const hash = this._hash;
			const move = this._undoMove();
			if (move) {
				const prettyMove = new Move(this, move);
				this._decPositionCount(hash);
				return prettyMove;
			}
			return null;
		}
		_undoMove() {
			const old = this._history.pop();
			if (old === void 0) return null;
			this._hash ^= this._epKey();
			this._hash ^= this._castlingKey();
			const move = old.move;
			this._kings = old.kings;
			this._turn = old.turn;
			this._castling = old.castling;
			this._epSquare = old.epSquare;
			this._halfMoves = old.halfMoves;
			this._moveNumber = old.moveNumber;
			this._hash ^= this._epKey();
			this._hash ^= this._castlingKey();
			this._hash ^= SIDE_KEY;
			const us = this._turn;
			const them = swapColor(us);
			if (move.flags & BITS.NULL_MOVE) return move;
			this._movePiece(move.to, move.from);
			if (move.piece) {
				this._clear(move.from);
				this._set(move.from, {
					type: move.piece,
					color: us
				});
			}
			if (move.captured) {
				if (move.flags & BITS.EP_CAPTURE) {
					let index;
					if (us === BLACK) index = move.to - 16;
					else index = move.to + 16;
					this._set(index, {
						type: PAWN,
						color: them
					});
				} else this._set(move.to, {
					type: move.captured,
					color: them
				});
			}
			if (move.flags & (BITS.KSIDE_CASTLE | BITS.QSIDE_CASTLE)) {
				let castlingTo, castlingFrom;
				if (move.flags & BITS.KSIDE_CASTLE) {
					castlingTo = move.to + 1;
					castlingFrom = move.to - 1;
				} else {
					castlingTo = move.to - 2;
					castlingFrom = move.to + 1;
				}
				this._movePiece(castlingFrom, castlingTo);
			}
			return move;
		}
		pgn({ newline = "\n", maxWidth = 0 } = {}) {
			const result = [];
			let headerExists = false;
			for (const i in this._header) {
				if (this._header[i]) result.push(`[${i} "${this._header[i]}"]` + newline);
				headerExists = true;
			}
			if (headerExists && this._history.length) result.push(newline);
			const appendComment = (moveString) => {
				const comment = this._comments[this.fen()];
				if (typeof comment !== "undefined") {
					const delimiter = moveString.length > 0 ? " " : "";
					moveString = `${moveString}${delimiter}{${comment}}`;
				}
				return moveString;
			};
			const reversedHistory = [];
			while (this._history.length > 0) reversedHistory.push(this._undoMove());
			const moves = [];
			let moveString = "";
			if (reversedHistory.length === 0) moves.push(appendComment(""));
			while (reversedHistory.length > 0) {
				moveString = appendComment(moveString);
				const move = reversedHistory.pop();
				if (!move) break;
				if (!this._history.length && move.color === "b") {
					const prefix = `${this._moveNumber}. ...`;
					moveString = moveString ? `${moveString} ${prefix}` : prefix;
				} else if (move.color === "w") {
					if (moveString.length) moves.push(moveString);
					moveString = this._moveNumber + ".";
				}
				moveString = moveString + " " + this._moveToSan(move, this._moves({ legal: true }));
				this._makeMove(move);
			}
			if (moveString.length) moves.push(appendComment(moveString));
			moves.push(this._header.Result || "*");
			if (maxWidth === 0) return result.join("") + moves.join(" ");
			const strip = function() {
				if (result.length > 0 && result[result.length - 1] === " ") {
					result.pop();
					return true;
				}
				return false;
			};
			const wrapComment = function(width, move) {
				for (const token of move.split(" ")) {
					if (!token) continue;
					if (width + token.length > maxWidth) {
						while (strip()) width--;
						result.push(newline);
						width = 0;
					}
					result.push(token);
					width += token.length;
					result.push(" ");
					width++;
				}
				if (strip()) width--;
				return width;
			};
			let currentWidth = 0;
			for (let i = 0; i < moves.length; i++) {
				if (currentWidth + moves[i].length > maxWidth) {
					if (moves[i].includes("{")) {
						currentWidth = wrapComment(currentWidth, moves[i]);
						continue;
					}
				}
				if (currentWidth + moves[i].length > maxWidth && i !== 0) {
					if (result[result.length - 1] === " ") result.pop();
					result.push(newline);
					currentWidth = 0;
				} else if (i !== 0) {
					result.push(" ");
					currentWidth++;
				}
				result.push(moves[i]);
				currentWidth += moves[i].length;
			}
			return result.join("");
		}
		/**
		* @deprecated Use `setHeader` and `getHeaders` instead. This method will return null header tags (which is not what you want)
		*/
		header(...args) {
			for (let i = 0; i < args.length; i += 2) if (typeof args[i] === "string" && typeof args[i + 1] === "string") this._header[args[i]] = args[i + 1];
			return this._header;
		}
		setHeader(key, value) {
			this._header[key] = value ?? SEVEN_TAG_ROSTER[key] ?? null;
			return this.getHeaders();
		}
		removeHeader(key) {
			if (key in this._header) {
				this._header[key] = SEVEN_TAG_ROSTER[key] || null;
				return true;
			}
			return false;
		}
		getHeaders() {
			const nonNullHeaders = {};
			for (const [key, value] of Object.entries(this._header)) if (value !== null) nonNullHeaders[key] = value;
			return nonNullHeaders;
		}
		loadPgn(pgn, { strict = false, newlineChar = "\r?\n" } = {}) {
			if (newlineChar !== "\r?\n") pgn = pgn.replace(new RegExp(newlineChar, "g"), "\n");
			const parsedPgn = peg$parse(pgn);
			this.reset();
			const headers = parsedPgn.headers;
			let fen = "";
			for (const key in headers) {
				if (key.toLowerCase() === "fen") fen = headers[key];
				this.header(key, headers[key]);
			}
			if (!strict) {
				if (fen) this.load(fen, { preserveHeaders: true });
			} else if (headers["SetUp"] === "1") {
				if (!("FEN" in headers)) throw new Error("Invalid PGN: FEN tag must be supplied with SetUp tag");
				this.load(headers["FEN"], { preserveHeaders: true });
			}
			let node = parsedPgn.root;
			while (node) {
				if (node.move) {
					const move = this._moveFromSan(node.move, strict);
					if (move == null) throw new Error(`Invalid move in PGN: ${node.move}`);
					else {
						this._makeMove(move);
						this._incPositionCount();
					}
				}
				if (node.comment !== void 0) this._comments[this.fen()] = node.comment;
				node = node.variations[0];
			}
			const result = parsedPgn.result;
			if (result && Object.keys(this._header).length && this._header["Result"] !== result) this.setHeader("Result", result);
		}
		_moveToSan(move, moves) {
			let output = "";
			if (move.flags & BITS.KSIDE_CASTLE) output = "O-O";
			else if (move.flags & BITS.QSIDE_CASTLE) output = "O-O-O";
			else if (move.flags & BITS.NULL_MOVE) return SAN_NULLMOVE;
			else {
				if (move.piece !== PAWN) {
					const disambiguator = getDisambiguator(move, moves);
					output += move.piece.toUpperCase() + disambiguator;
				}
				if (move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) {
					if (move.piece === PAWN) output += algebraic(move.from)[0];
					output += "x";
				}
				output += algebraic(move.to);
				if (move.promotion) output += "=" + move.promotion.toUpperCase();
			}
			this._makeMove(move);
			if (this.isCheck()) {
				if (this.isCheckmate()) output += "#";
				else output += "+";
			}
			this._undoMove();
			return output;
		}
		_moveFromSan(move, strict = false) {
			let cleanMove = strippedSan(move);
			if (!strict) {
				if (cleanMove === "0-0") cleanMove = "O-O";
				else if (cleanMove === "0-0-0") cleanMove = "O-O-O";
			}
			if (cleanMove == SAN_NULLMOVE) return {
				color: this._turn,
				from: 0,
				to: 0,
				piece: "k",
				flags: BITS.NULL_MOVE
			};
			let pieceType = inferPieceType(cleanMove);
			let moves = this._moves({
				legal: true,
				piece: pieceType
			});
			for (let i = 0, len = moves.length; i < len; i++) if (cleanMove === strippedSan(this._moveToSan(moves[i], moves))) return moves[i];
			if (strict) return null;
			let piece = void 0;
			let matches = void 0;
			let from = void 0;
			let to = void 0;
			let promotion = void 0;
			let overlyDisambiguated = false;
			matches = cleanMove.match(/([pnbrqkPNBRQK])?([a-h][1-8])x?-?([a-h][1-8])([qrbnQRBN])?/);
			if (matches) {
				piece = matches[1];
				from = matches[2];
				to = matches[3];
				promotion = matches[4];
				if (from.length == 1) overlyDisambiguated = true;
			} else {
				matches = cleanMove.match(/([pnbrqkPNBRQK])?([a-h]?[1-8]?)x?-?([a-h][1-8])([qrbnQRBN])?/);
				if (matches) {
					piece = matches[1];
					from = matches[2];
					to = matches[3];
					promotion = matches[4];
					if (from.length == 1) overlyDisambiguated = true;
				}
			}
			pieceType = inferPieceType(cleanMove);
			moves = this._moves({
				legal: true,
				piece: piece ? piece : pieceType
			});
			if (!to) return null;
			for (let i = 0, len = moves.length; i < len; i++) if (!from) {
				if (cleanMove === strippedSan(this._moveToSan(moves[i], moves)).replace("x", "")) return moves[i];
			} else if ((!piece || piece.toLowerCase() == moves[i].piece) && Ox88[from] == moves[i].from && Ox88[to] == moves[i].to && (!promotion || promotion.toLowerCase() == moves[i].promotion)) return moves[i];
			else if (overlyDisambiguated) {
				const square = algebraic(moves[i].from);
				if ((!piece || piece.toLowerCase() == moves[i].piece) && Ox88[to] == moves[i].to && (from == square[0] || from == square[1]) && (!promotion || promotion.toLowerCase() == moves[i].promotion)) return moves[i];
			}
			return null;
		}
		ascii() {
			let s = "   +------------------------+\n";
			for (let i = Ox88.a8; i <= Ox88.h1; i++) {
				if (file(i) === 0) s += " " + "87654321"[rank(i)] + " |";
				if (this._board[i]) {
					const piece = this._board[i].type;
					const symbol = this._board[i].color === WHITE ? piece.toUpperCase() : piece.toLowerCase();
					s += " " + symbol + " ";
				} else s += " . ";
				if (i + 1 & 136) {
					s += "|\n";
					i += 8;
				}
			}
			s += "   +------------------------+\n";
			s += "     a  b  c  d  e  f  g  h";
			return s;
		}
		perft(depth) {
			const moves = this._moves({ legal: false });
			let nodes = 0;
			const color = this._turn;
			for (let i = 0, len = moves.length; i < len; i++) {
				this._makeMove(moves[i]);
				if (!this._isKingAttacked(color)) {
					if (depth - 1 > 0) nodes += this.perft(depth - 1);
					else nodes++;
				}
				this._undoMove();
			}
			return nodes;
		}
		setTurn(color) {
			if (this._turn == color) return false;
			this.move("--");
			return true;
		}
		turn() {
			return this._turn;
		}
		board() {
			const output = [];
			let row = [];
			for (let i = Ox88.a8; i <= Ox88.h1; i++) {
				if (this._board[i] == null) row.push(null);
				else row.push({
					square: algebraic(i),
					type: this._board[i].type,
					color: this._board[i].color
				});
				if (i + 1 & 136) {
					output.push(row);
					row = [];
					i += 8;
				}
			}
			return output;
		}
		squareColor(square) {
			if (square in Ox88) {
				const sq = Ox88[square];
				return (rank(sq) + file(sq)) % 2 === 0 ? "light" : "dark";
			}
			return null;
		}
		history({ verbose = false } = {}) {
			const reversedHistory = [];
			const moveHistory = [];
			while (this._history.length > 0) reversedHistory.push(this._undoMove());
			while (true) {
				const move = reversedHistory.pop();
				if (!move) break;
				if (verbose) moveHistory.push(new Move(this, move));
				else moveHistory.push(this._moveToSan(move, this._moves()));
				this._makeMove(move);
			}
			return moveHistory;
		}
		_getPositionCount(hash) {
			return this._positionCount.get(hash) ?? 0;
		}
		_incPositionCount() {
			this._positionCount.set(this._hash, (this._positionCount.get(this._hash) ?? 0) + 1);
		}
		_decPositionCount(hash) {
			const currentCount = this._positionCount.get(hash) ?? 0;
			if (currentCount === 1) this._positionCount.delete(hash);
			else this._positionCount.set(hash, currentCount - 1);
		}
		_pruneComments() {
			const reversedHistory = [];
			const currentComments = {};
			const copyComment = (fen) => {
				if (fen in this._comments) currentComments[fen] = this._comments[fen];
			};
			while (this._history.length > 0) reversedHistory.push(this._undoMove());
			copyComment(this.fen());
			while (true) {
				const move = reversedHistory.pop();
				if (!move) break;
				this._makeMove(move);
				copyComment(this.fen());
			}
			this._comments = currentComments;
		}
		getComment() {
			return this._comments[this.fen()];
		}
		setComment(comment) {
			this._comments[this.fen()] = comment.replace("{", "[").replace("}", "]");
		}
		/**
		* @deprecated Renamed to `removeComment` for consistency
		*/
		deleteComment() {
			return this.removeComment();
		}
		removeComment() {
			const comment = this._comments[this.fen()];
			delete this._comments[this.fen()];
			return comment;
		}
		getComments() {
			this._pruneComments();
			return Object.keys(this._comments).map((fen) => {
				return {
					fen,
					comment: this._comments[fen]
				};
			});
		}
		/**
		* @deprecated Renamed to `removeComments` for consistency
		*/
		deleteComments() {
			return this.removeComments();
		}
		removeComments() {
			this._pruneComments();
			return Object.keys(this._comments).map((fen) => {
				const comment = this._comments[fen];
				delete this._comments[fen];
				return {
					fen,
					comment
				};
			});
		}
		setCastlingRights(color, rights) {
			for (const side of [KING, QUEEN]) if (rights[side] !== void 0) {
				if (rights[side]) this._castling[color] |= SIDES[side];
				else this._castling[color] &= ~SIDES[side];
			}
			this._updateCastlingRights();
			const result = this.getCastlingRights(color);
			return (rights[KING] === void 0 || rights[KING] === result[KING]) && (rights[QUEEN] === void 0 || rights[QUEEN] === result[QUEEN]);
		}
		getCastlingRights(color) {
			return {
				[KING]: (this._castling[color] & SIDES[KING]) !== 0,
				[QUEEN]: (this._castling[color] & SIDES[QUEEN]) !== 0
			};
		}
		moveNumber() {
			return this._moveNumber;
		}
	};
	exports.Chess = Chess;
})))();
var EngineCancelled = class extends Error {
	constructor() {
		super("engine job cancelled");
		this.name = "EngineCancelled";
	}
};
var EngineFailed = class extends Error {
	constructor(msg) {
		super(msg);
		this.name = "EngineFailed";
	}
};
const STARTUP_TIMEOUT = 2e4;
var StockfishEngine = class {
	createWorker;
	worker = null;
	ready = null;
	queue = [];
	current = null;
	waiters = [];
	multiPv = 1;
	limitElo = null;
	constructor(createWorker) {
		this.createWorker = createWorker;
	}
	/** 미리 로드(첫 대국을 빠르게) */
	warmup() {
		return this.ensure();
	}
	analyze(fen, opts = {}) {
		return new Promise((resolve, reject) => {
			const job = {
				fen,
				opts,
				resolve,
				reject,
				lines: /* @__PURE__ */ new Map(),
				cancelled: false,
				preempted: false
			};
			this.enqueue(job);
			this.ensure().then(() => this.pump(), (e) => {
				this.queue = this.queue.filter((j) => j !== job);
				reject(e);
			});
		});
	}
	/** 태그가 일치하는(생략 시 전부) 대기/진행 작업 취소 */
	cancel(tag) {
		const match = (j) => tag === void 0 || j.opts.tag === tag;
		const removed = this.queue.filter(match);
		this.queue = this.queue.filter((j) => !match(j));
		for (const j of removed) j.reject(new EngineCancelled());
		if (this.current && match(this.current) && !this.current.cancelled) {
			this.current.cancelled = true;
			if (!this.current.preempted) this.send("stop");
		}
	}
	/** 테스트·진단용 */
	get pending() {
		return this.queue.length + (this.current ? 1 : 0);
	}
	prio(j) {
		return j.opts.priority ?? 0;
	}
	enqueue(job) {
		let i = this.queue.findIndex((j) => this.prio(j) < this.prio(job));
		if (i < 0) i = this.queue.length;
		this.queue.splice(i, 0, job);
	}
	send(cmd) {
		this.worker?.postMessage(cmd);
	}
	waitFor(token) {
		return new Promise((res) => this.waiters.push({
			token,
			fn: res
		}));
	}
	ensure() {
		if (this.ready) return this.ready;
		const p = new Promise((resolve, reject) => {
			let w;
			try {
				w = this.createWorker();
			} catch (e) {
				reject(new EngineFailed("엔진을 시작할 수 없습니다: " + e.message));
				return;
			}
			this.worker = w;
			const timer = setTimeout(() => {
				reject(new EngineFailed("엔진 응답이 없습니다(시간 초과)."));
				this.fail(new EngineFailed("엔진 시작 시간 초과"));
			}, STARTUP_TIMEOUT);
			w.onmessage = (ev) => this.onLine(typeof ev.data === "string" ? ev.data : String(ev.data));
			w.onerror = (ev) => {
				clearTimeout(timer);
				const err = new EngineFailed("엔진 오류: " + (ev?.message ?? "unknown"));
				reject(err);
				this.fail(err);
			};
			(async () => {
				const uciok = this.waitFor("uciok");
				this.send("uci");
				await uciok;
				this.send("setoption name Hash value 32");
				this.send("setoption name UCI_LimitStrength value false");
				this.send("setoption name MultiPV value 1");
				const ok = this.waitFor("readyok");
				this.send("isready");
				await ok;
				clearTimeout(timer);
				resolve();
			})();
		});
		this.ready = p;
		return p;
	}
	/** 워커 장애: 모든 작업 실패, 다음 요청 때 새 워커로 재시작 */
	fail(err) {
		const jobs = [...this.queue, ...this.current ? [this.current] : []];
		this.queue = [];
		this.current = null;
		for (const j of jobs) j.reject(err);
		try {
			this.worker?.terminate();
		} catch {}
		this.worker = null;
		this.ready = null;
		this.waiters = [];
		this.multiPv = 1;
		this.limitElo = null;
	}
	pump() {
		if (!this.worker) return;
		if (this.current) {
			const next = this.queue[0];
			const cur = this.current;
			if (next && this.prio(next) > this.prio(cur) && !cur.preempted && !cur.cancelled) {
				cur.preempted = true;
				this.send("stop");
			}
			return;
		}
		const job = this.queue.shift();
		if (!job) return;
		this.current = job;
		const multipv = Math.max(1, job.opts.multipv ?? 1);
		if (multipv !== this.multiPv) {
			this.send(`setoption name MultiPV value ${multipv}`);
			this.multiPv = multipv;
		}
		const elo = job.opts.limitElo ?? null;
		if (elo !== this.limitElo) {
			if (elo === null) this.send("setoption name UCI_LimitStrength value false");
			else {
				this.send("setoption name UCI_LimitStrength value true");
				this.send(`setoption name UCI_Elo value ${Math.round(elo)}`);
			}
			this.limitElo = elo;
		}
		this.send(`position fen ${job.fen}`);
		if (job.opts.movetime) this.send(`go movetime ${job.opts.movetime}`);
		else this.send(`go depth ${job.opts.depth ?? 12}`);
	}
	onLine(line) {
		for (const w of this.waiters.filter((x) => line.startsWith(x.token))) {
			this.waiters = this.waiters.filter((x) => x !== w);
			w.fn();
		}
		const job = this.current;
		if (!job) return;
		if (line.startsWith("info ") && line.includes(" pv ")) {
			if (job.preempted || line.includes(" lowerbound") || line.includes(" upperbound")) return;
			const parsed = parseInfo(line, job.fen.split(" ")[1] === "b");
			if (parsed) {
				job.lines.set(parsed.mpv, parsed.line);
				const want = Math.max(1, job.opts.multipv ?? 1);
				if (job.opts.onInfo && !job.cancelled && (parsed.mpv === want || parsed.mpv === job.lines.size)) {
					const lines = [...job.lines.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
					if (lines.every((l) => l.depth === parsed.line.depth)) job.opts.onInfo(lines, parsed.line.depth);
				}
			}
			return;
		}
		if (line.startsWith("bestmove")) {
			this.current = null;
			if (job.cancelled) job.reject(new EngineCancelled());
			else if (job.preempted) {
				job.preempted = false;
				job.lines.clear();
				this.enqueue(job);
			} else {
				const bm = line.split(/\s+/)[1];
				const lines = [...job.lines.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
				job.resolve({
					fen: job.fen,
					bestmove: bm && bm !== "(none)" ? bm : null,
					lines
				});
			}
			this.pump();
		}
	}
};
function num(line, key) {
	const m = line.match(new RegExp(`(?:^| )${key} (-?\\d+)`));
	return m ? parseInt(m[1], 10) : void 0;
}
/** UCI info 줄 파싱(점수는 백 기준으로 변환) */
function parseInfo(line, blackToMove) {
	const depth = num(line, "depth");
	const pvStr = line.split(" pv ")[1];
	if (depth === void 0 || !pvStr) return null;
	const mpv = num(line, "multipv") ?? 1;
	const cp = num(line, "score cp");
	const mate = num(line, "score mate");
	const sgn = blackToMove ? -1 : 1;
	const pv = pvStr.trim().split(/\s+/);
	const score = mate !== void 0 ? { mate: sgn * mate } : { cp: sgn * (cp ?? 0) };
	return {
		mpv,
		line: {
			uci: pv[0],
			pv,
			score,
			depth
		}
	};
}
function browserWorker() {
	const url = new URL("engine/stockfish-19-lite-single.js", document.baseURI).href;
	return new Worker(url);
}
const engine = new StockfishEngine(browserWorker);
// src/engine/humanize.ts
const VAL = {
	p: 1,
	n: 3,
	b: 3,
	r: 5,
	q: 9,
	k: 0
};
function pieceCount(c) {
	let n = 0;
	for (const row of c.board()) for (const p of row) if (p && p.type !== "k" && p.type !== "p") n++;
	return n;
}
/**
* 수의 "자연스러움" 점수: 수읽기 없이 겉보기로 끌리는 정도.
* 안전 여부(상대 응수)는 일부러 보지 않음 → 이 점수로 고른 수가 사람다운 실수가 됨
* (지켜진 기물을 덥석 잡기, 상대 위협을 못 보고 자기 계획대로 두기 등).
*/
function naturalness(fen, m) {
	const c = new import_chess.Chess(fen);
	const ply = (parseInt(fen.split(" ")[5], 10) - 1) * 2 + (c.turn() === "b" ? 1 : 0);
	const opening = ply < 20;
	const endgame = pieceCount(c) <= 4;
	const backRank = m.color === "w" ? "1" : "8";
	const inCheck = c.inCheck();
	let s = 0;
	if (m.captured) s += 1 + VAL[m.captured] * .9;
	if (m.promotion) s += 6;
	if (m.san.includes("+")) s += 1.1;
	if (m.isKingsideCastle() || m.isQueensideCastle()) s += 2.4;
	const file = m.to[0];
	const rank = Number(m.to[1]);
	if ("cdef".includes(file) && rank >= 3 && rank <= 6) s += .4;
	if (m.piece === "p") {
		if (opening && "de".includes(m.from[0])) s += 1.3;
		else if (opening && "cf".includes(m.from[0])) s += .5;
		else if (opening && "ah".includes(m.from[0])) s -= .9;
		if (endgame) s += .6 + (m.color === "w" ? rank : 9 - rank) * .1;
	} else if (m.piece === "n" || m.piece === "b") {
		if (m.from[1] === backRank && opening) s += 1.6;
		if (m.to[1] === backRank) s -= 1.2;
		if (m.piece === "n" && "ah".includes(file)) s -= .4;
	} else if (m.piece === "r") {
		if (opening && !m.captured) s -= .8;
	} else if (m.piece === "q") {
		if (ply < 8 && !m.captured) s -= .6;
	} else if (m.piece === "k" && !m.isKingsideCastle() && !m.isQueensideCastle()) s += endgame ? .6 : inCheck ? 0 : -3;
	c.move(m.san);
	for (const row of c.board()) for (const p of row) {
		if (!p || p.color === m.color || p.type === "k") continue;
		if (c.attackers(p.square, m.color).includes(m.to)) s += .25 + VAL[p.type] * .08;
	}
	return s;
}
// src/engine/bots.ts
const BOTS = [
	{
		id: "chick",
		name: "병아리 삐약",
		avatar: {
			piece: "p",
			color: "#e2a91e"
		},
		elo: 400,
		group: "입문",
		desc: "체스를 막 배운 병아리. 기물을 자주 놓쳐요.",
		cfg: {
			kind: "soft",
			depth: 1,
			multipv: 8,
			temp: 990,
			natW: .6,
			blunder: .26,
			maxLoss: 1200
		},
		tempo: 1.6,
		talk: {
			start: ["삐약! 나 체스 배웠어!", "말은 어떻게 움직이더라…?"],
			capture: ["앗, 그거 내 거였는데!", "삐약?!"],
			check: ["체크! 맞지? 맞지?"],
			win: ["삐약삐약! 이겼다!!"],
			lose: ["삐약… 다음엔 이길 거야."],
			draw: ["비겼다! 삐약!"]
		}
	},
	{
		id: "sprout",
		name: "새싹 토리",
		avatar: {
			piece: "p",
			color: "#4f9d63"
		},
		elo: 700,
		group: "입문",
		desc: "규칙은 다 알아요. 가끔 큰 실수를 합니다.",
		cfg: {
			kind: "soft",
			depth: 2,
			multipv: 8,
			temp: 800,
			natW: .5,
			blunder: .265,
			maxLoss: 1e3
		},
		tempo: 2,
		talk: {
			start: ["안녕! 천천히 둬도 돼.", "오늘은 캐슬링을 꼭 해볼 거야."],
			capture: ["으, 놓쳤다.", "그 기물 지켰어야 했는데!"],
			check: ["체크야!"],
			win: ["우와, 내가 이겼어!"],
			lose: ["잘 뒀다! 많이 배웠어."],
			draw: ["무승부! 좋은 게임이었어."]
		}
	},
	{
		id: "squirrel",
		name: "다람쥐 도토",
		avatar: {
			piece: "n",
			color: "#a8683a"
		},
		elo: 1e3,
		group: "초급",
		desc: "폰을 모으는 걸 좋아해요. 전술에 약한 편.",
		cfg: {
			kind: "soft",
			depth: 3,
			multipv: 6,
			temp: 690,
			natW: .35,
			blunder: .25,
			maxLoss: 900
		},
		tempo: 2.2,
		talk: {
			start: ["도토리 걸고 한 판!", "폰 하나도 소중해."],
			capture: ["내 도토리…!", "흥, 계산에 있었어."],
			check: ["체크! 도망가!"],
			win: ["도토리는 내 거!"],
			lose: ["잘했어. 도토리 줄게."],
			draw: ["도토리 반씩 나누자."]
		}
	},
	{
		id: "fox",
		name: "여우 루나",
		avatar: {
			piece: "b",
			color: "#d9602b"
		},
		elo: 1300,
		group: "중급",
		desc: "함정을 좋아하는 여우. 방심하면 당해요.",
		cfg: {
			kind: "soft",
			depth: 5,
			multipv: 5,
			temp: 560,
			natW: .25,
			blunder: .21,
			maxLoss: 700
		},
		tempo: 2.6,
		talk: {
			start: ["후후, 함정 조심해.", "네가 어떤 수를 둘지 궁금한걸."],
			capture: ["흥, 미끼였는데.", "좋아, 잡아가."],
			check: ["체크. 어디로 도망갈래?"],
			win: ["역시 함정에 걸렸네."],
			lose: ["내 함정을 다 피하다니…"],
			draw: ["오늘은 여기까지."]
		}
	},
	{
		id: "wolf",
		name: "늑대 그레이",
		avatar: {
			piece: "r",
			color: "#5f7384"
		},
		elo: 1600,
		group: "중급",
		desc: "끈질긴 수비와 날카로운 반격.",
		cfg: {
			kind: "soft",
			depth: 7,
			multipv: 5,
			temp: 320,
			natW: .15,
			blunder: .18,
			maxLoss: 600
		},
		tempo: 3,
		talk: {
			start: ["사냥 시작이다.", "약점을 보이면 물어뜯는다."],
			capture: ["…괜찮아. 아직이야.", "좋은 수군."],
			check: ["체크."],
			win: ["사냥 끝."],
			lose: ["인정하지. 네가 강했다."],
			draw: ["무승부라… 다음에 다시."]
		}
	},
	{
		id: "eagle",
		name: "독수리 하늘",
		avatar: {
			piece: "q",
			color: "#3d6bb3"
		},
		elo: 1900,
		group: "고급",
		desc: "판 전체를 내려다보는 전략가.",
		cfg: {
			kind: "soft",
			depth: 9,
			multipv: 4,
			temp: 200,
			natW: .1,
			blunder: .14,
			maxLoss: 500
		},
		tempo: 3.3,
		talk: {
			start: ["높은 곳에서 보면 다 보여.", "좋은 계획을 보여줘."],
			capture: ["계산했던 교환이야.", "예상보다 빠르군."],
			check: ["체크. 시야를 넓혀봐."],
			win: ["전략의 승리야."],
			lose: ["놀라운 수였어."],
			draw: ["균형 잡힌 게임이었어."]
		}
	},
	{
		id: "dragon",
		name: "용 미르",
		avatar: {
			piece: "k",
			color: "#a8323a"
		},
		elo: 2300,
		group: "마스터",
		desc: "전술과 엔드게임 모두 강한 마스터급.",
		cfg: {
			kind: "soft",
			depth: 12,
			multipv: 4,
			temp: 125,
			natW: .05,
			blunder: .125,
			maxLoss: 400
		},
		tempo: 3.6,
		talk: {
			start: ["도전자가 왔군.", "한 수 한 수 신중하게."],
			capture: ["흥미롭군.", "그 정도로는 안 된다."],
			check: ["체크."],
			win: ["더 수련하고 오거라."],
			lose: ["…훌륭하다. 인정하마."],
			draw: ["비김이라, 나쁘지 않군."]
		}
	},
	{
		id: "engine",
		name: "그랜드 엔진",
		avatar: {
			piece: "k",
			color: "#2a2420"
		},
		elo: 3e3,
		group: "마스터",
		desc: "제한 없는 Stockfish. 이기면 기적!",
		cfg: {
			kind: "max",
			movetime: 1500
		},
		tempo: 3,
		talk: {
			start: ["계산 시작.", "승률 계산 중… 99.8%."],
			capture: ["예측 범위 내.", "물질 균형 갱신."],
			check: ["체크."],
			win: ["게임 종료. 분석을 추천합니다."],
			lose: ["오류… 재계산 필요."],
			draw: ["무승부. 흥미로운 결과."]
		}
	}
];
function getBot(id) {
	return BOTS.find((b) => b.id === id) ?? BOTS[2];
}
function moverCp(s, whiteToMove) {
	const v = s.mate !== void 0 ? Math.sign(s.mate) * (1e5 - Math.abs(s.mate) * 100) : s.cp ?? 0;
	return whiteToMove ? v : -v;
}
/** 봇의 수 선택 */
async function chooseBotMove(bot, fen, rnd = Math.random) {
	const legal = new import_chess.Chess(fen).moves({ verbose: true });
	if (legal.length === 0) throw new Error("no legal moves");
	if (legal.length === 1) return {
		uci: legal[0].lan,
		gap: null
	};
	const cfg = bot.cfg;
	if (cfg.kind === "max") return {
		uci: (await engine.analyze(fen, {
			movetime: cfg.movetime,
			multipv: 1,
			limitElo: null,
			priority: 10,
			tag: "bot"
		})).bestmove ?? legal[0].lan,
		gap: null
	};
	const r = await engine.analyze(fen, {
		depth: cfg.depth,
		multipv: Math.min(cfg.multipv, legal.length),
		limitElo: null,
		priority: 10,
		tag: "bot"
	});
	if (!r.lines.length) return {
		uci: r.bestmove ?? legal[0].lan,
		gap: null
	};
	const wtm = fen.split(" ")[1] === "w";
	const vals = r.lines.map((l) => moverCp(l.score, wtm));
	const best = Math.max(...vals);
	const sorted = [...vals].sort((a, b) => b - a);
	const gap = sorted.length > 1 ? Math.min(2e3, sorted[0] - sorted[1]) : null;
	if (best > 9e4 && rnd() < .7) return {
		uci: r.lines[vals.indexOf(best)].uci,
		gap
	};
	if (rnd() < cfg.blunder) {
		const b = await humanBlunder(fen, legal, wtm, cfg.maxLoss, rnd);
		if (b) return {
			uci: b,
			gap,
			impulsive: true
		};
	}
	const winning = best >= 400;
	const temp = winning ? cfg.temp * .3 : cfg.temp;
	const natW = winning ? cfg.natW * .5 : cfg.natW;
	const byUci = new Map(legal.map((m) => [m.lan, m]));
	const score = r.lines.map((l, i) => {
		const m = byUci.get(l.uci);
		const nat = m ? naturalness(fen, m) : 0;
		return (Math.max(vals[i], best - 2e3) - best) / temp + natW * nat;
	});
	const top = Math.max(...score);
	const ws = score.map((v) => Math.exp(v - top));
	let x = rnd() * ws.reduce((a, b) => a + b, 0);
	for (let i = 0; i < ws.length; i++) if ((x -= ws[i]) <= 0) return {
		uci: r.lines[i].uci,
		gap
	};
	return {
		uci: r.lines[0].uci,
		gap
	};
}
/** 모든 수를 얕게 평가해, 손해(≥150cp)인 수 중 가장 그럴듯해 보이는 것을 고름. 없으면 null */
async function humanBlunder(fen, legal, wtm, maxLoss, rnd) {
	const all = await engine.analyze(fen, {
		depth: 6,
		multipv: Math.min(legal.length, 120),
		limitElo: null,
		priority: 10,
		tag: "bot"
	});
	if (all.lines.length < 2) return null;
	const vals = all.lines.map((l) => moverCp(l.score, wtm));
	const best = Math.max(...vals);
	const byUci = new Map(legal.map((m) => [m.lan, m]));
	const nat = new Map(legal.map((m) => [m.lan, naturalness(fen, m)]));
	const topNat = Math.max(...nat.values());
	const cands = all.lines.map((l, i) => ({
		uci: l.uci,
		loss: best - vals[i],
		n: nat.get(l.uci) ?? -99
	})).filter((c) => byUci.has(c.uci) && c.loss >= 150 && c.loss <= maxLoss && c.n >= topNat - 2.5);
	if (!cands.length) return null;
	const ws = cands.map((c) => Math.exp((c.n - topNat) / .8));
	let x = rnd() * ws.reduce((a, b) => a + b, 0);
	for (let i = 0; i < ws.length; i++) if ((x -= ws[i]) <= 0) return cands[i].uci;
	return cands[0].uci;
}
// src/review/winprob.ts
/** 백 기준 기대 점수(0~1). 공개 데이터로 맞춘 로지스틱 곡선 */
function winWhite(s) {
	if (s.mate !== void 0) {
		if (s.mate > 0) return 1;
		if (s.mate < 0) return 0;
		return .5;
	}
	const cp = Math.max(-1500, Math.min(1500, s.cp ?? 0));
	return 1 / (1 + Math.exp(-.00368208 * cp));
}
function winFor(s, color) {
	const w = winWhite(s);
	return color === "w" ? w : 1 - w;
}
/** 수 하나의 정확도(0~100). Δ는 승률 % 단위 */
function moveAccuracy(winBefore, winAfter) {
	const d = Math.max(0, (winBefore - winAfter) * 100);
	const a = 103.1668100711649 * Math.exp(-.04354415386753951 * d) - 3.166924740191411;
	return Math.max(0, Math.min(100, a));
}
/** 게임 정확도: 산술평균과 조화평균의 평균(큰 실수에 더 민감) */
function gameAccuracy(accs) {
	if (accs.length === 0) return 0;
	return (accs.reduce((a, b) => a + b, 0) / accs.length + accs.length / accs.reduce((a, b) => a + 1 / Math.max(1, b), 0)) / 2;
}
// scripts/calibrate/run.ts
const require = createRequire(import.meta.url);
const node = new StockfishEngine(() => {
	const w = {
		onmessage: null,
		onerror: null,
		postMessage: (m) => sf.processCommand(m),
		terminate: () => sf.terminate?.()
	};
	const sf = require("stockfish")("lite-single", (l) => w.onmessage?.({ data: l }));
	return w;
});
Object.assign(engine, {
	analyze: node.analyze.bind(node),
	cancel: node.cancel.bind(node)
});
const DEPTH = 12;
async function play(botId, games, out, cfgJson, tag) {
	const base = getBot(botId);
	const bot = cfgJson ? {
		...base,
		cfg: {
			...base.cfg,
			...JSON.parse(cfgJson)
		}
	} : base;
	const label = tag ?? botId;
	for (let g = 0; g < games; g++) {
		const c = new import_chess.Chess();
		while (!c.isGameOver() && c.history().length < 200) {
			const { uci } = await chooseBotMove(bot, c.fen());
			c.move({
				from: uci.slice(0, 2),
				to: uci.slice(2, 4),
				promotion: uci[4] || void 0
			});
		}
		appendFileSync(out, JSON.stringify({
			id: `${label}-${process.pid}-${g}`,
			bot: label,
			san: c.history()
		}) + "\n");
	}
}
/** 끝난 국면의 점수(백 기준): 메이트 당한 쪽이 0, 무승부 0.5 */
function terminal(c) {
	if (c.isCheckmate()) return { mate: c.turn() === "w" ? -1 : 1 };
	if (c.isDraw()) return { cp: 0 };
	return null;
}
async function analyze(inp, out, shard, shards) {
	const lines = readFileSync(inp, "utf8").trim().split("\n");
	writeFileSync(out, "");
	for (let i = shard; i < lines.length; i += shards) {
		const g = JSON.parse(lines[i]);
		const c = new import_chess.Chess();
		const scores = [];
		const movers = [];
		let ok = true;
		for (let k = 0; k <= g.san.length; k++) {
			const t = terminal(c);
			if (t) scores.push(t);
			else {
				const r = await node.analyze(c.fen(), {
					depth: DEPTH,
					multipv: 1
				});
				scores.push(r.lines[0]?.score ?? { cp: 0 });
			}
			if (k === g.san.length) break;
			movers.push(c.turn());
			try {
				c.move(g.san[k]);
			} catch {
				ok = false;
				break;
			}
		}
		if (!ok) continue;
		const res = {
			id: g.id,
			elo: g.elo,
			bot: g.bot,
			plies: g.san.length
		};
		for (const side of ["w", "b"]) {
			const accs = [];
			let blunders = 0, mistakes = 0, cpl = 0, n = 0;
			movers.forEach((m, k) => {
				if (m !== side) return;
				const before = winFor(scores[k], side);
				const after = winFor(scores[k + 1], side);
				accs.push(moveAccuracy(before, after));
				const d = (before - after) * 100;
				if (d >= 15) blunders++;
				else if (d >= 10) mistakes++;
				const cp = (s) => s.mate !== void 0 ? Math.sign(s.mate) * 1e3 : Math.max(-1e3, Math.min(1e3, s.cp ?? 0));
				cpl += Math.max(0, (side === "w" ? 1 : -1) * (cp(scores[k]) - cp(scores[k + 1])));
				n++;
			});
			res[side] = {
				acc: gameAccuracy(accs),
				mean: accs.reduce((a, b) => a + b, 0) / Math.max(1, n),
				blunders,
				mistakes,
				acpl: cpl / Math.max(1, n),
				n
			};
		}
		appendFileSync(out, JSON.stringify(res) + "\n");
	}
}
/** 두 봇 맞대결(색 번갈아). 결과를 JSONL로: {a, b, aWhite, result} */
async function match(a, b, games, out) {
	const A = getBot(a), B = getBot(b);
	for (let g = 0; g < games; g++) {
		const aWhite = (g + process.pid) % 2 === 0;
		const c = new import_chess.Chess();
		while (!c.isGameOver() && c.history().length < 250) {
			const { uci } = await chooseBotMove(c.turn() === "w" === aWhite ? A : B, c.fen());
			c.move({
				from: uci.slice(0, 2),
				to: uci.slice(2, 4),
				promotion: uci[4] || void 0
			});
		}
		const result = c.isCheckmate() ? c.turn() === "w" ? "0-1" : "1-0" : "1/2-1/2";
		appendFileSync(out, JSON.stringify({
			a,
			b,
			aWhite,
			result,
			plies: c.history().length
		}) + "\n");
	}
}
const [mode, ...args] = process.argv.slice(2);
(async () => {
	if (mode === "play") await play(args[0], Number(args[1]), args[2], args[3], args[4]);
	else if (mode === "match") await match(args[0], args[1], Number(args[2]), args[3]);
	else if (mode === "analyze") await analyze(args[0], args[1], Number(args[2]), Number(args[3]));
	node.cancel();
	process.exit(0);
})();
export {};
