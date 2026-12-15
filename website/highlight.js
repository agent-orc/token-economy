// Tokenize text nodes so source links and copy controls keep their original DOM.
(() => {
  const words = {
    csharp: 'using namespace public private static class record enum void string int decimal bool var new is as null true false if else return foreach in await async out with switch case default',
    javascript: 'import export from default const let var function class extends new return if else for of in async await true false null undefined interface type string number boolean readonly',
    shell: 'dotnet python python3 node curl git if then else fi for in do done',
    python: 'from import as def class return if elif else for in while with lambda pass await async True False None and or not',
    json: 'true false null'
  };
  const keywords = Object.fromEntries(Object.entries(words).map(([k,v]) => [k, new Set(v.split(' '))]));
  const tokens = /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<string>\$?@"(?:[^"]|"")*"|\$?"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(?<number>\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|(?<word>[A-Za-z_]\w*)/gi;
  const hashTokens = /(?<comment>#[^\n]*)|(?<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(?<number>\b\d+(?:\.\d+)?\b)|(?<word>[A-Za-z_]\w*)/g;
  for (const code of document.querySelectorAll('pre code[data-language]')) {
    const lang = code.dataset.language === 'typescript' ? 'javascript' : code.dataset.language;
    if (!keywords[lang]) continue;
    const pattern = lang === 'shell' || lang === 'python' ? hashTokens : tokens;
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      let end = 0;
      for (const m of node.data.matchAll(pattern)) {
        const { comment, string, number } = m.groups;
        const kind = comment ? 'comment' : string ? 'string' : number ? 'number' :
          keywords[lang].has(m[0]) ? 'keyword' : /^[A-Z]/.test(m[0]) ? 'type' : null;
        if (!kind) continue;
        const span = document.createElement('span');
        span.className = 'tok-' + kind;
        span.textContent = m[0];
        fragment.append(node.data.slice(end, m.index), span);
        end = m.index + m[0].length;
      }
      fragment.append(node.data.slice(end));
      node.replaceWith(fragment);
    }
  }
})();
