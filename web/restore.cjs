const fs = require('fs');

const path = 'C:/Users/Administrator/.gemini/antigravity-ide/brain/404bcc85-88ec-4a7c-9b1c-ad43af8562eb/.system_generated/logs/transcript_full.jsonl';
const data = fs.readFileSync(path, 'utf8').split('\n').filter(Boolean);

let restored = {};

data.forEach(line => {
  try {
    const p = JSON.parse(line);
    if (p.tool_calls) {
      p.tool_calls.forEach(tc => {
        if (tc.name === 'replace_file_content' || tc.name === 'write_to_file') {
          
          let args;
          if (tc.args && typeof tc.args === 'string') {
            args = JSON.parse(tc.args);
          } else if (tc.args) {
            args = tc.args;
          }
          
          if (args && args.TargetFile && args.TargetFile.includes('src/pages')) {
            restored[args.TargetFile] = args.ReplacementContent || args.CodeContent || '';
          }
        }
      });
    }
  } catch(e) {}
});

Object.keys(restored).forEach(f => {
  let c = restored[f];
  if (!c) return;
  // Fix the syntax error TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?
  c = c.replace(/>\s([A-Z0-9_\s:.\-\[\]]+?)(?=(?:<\/p>|<\/span>|<\/div>|<\/pre>|<\/h3>|<\/h4>|<\/li>))/g, '{`>`} $1');
  
  // Also fix lines like: `<p>> MESSAGE</p>` which are `<p>>` directly
  c = c.replace(/<([a-z0-9]+)(\s[^>]*)?>(\s*)>([^<]*)<\/\1>/gi, '<$1$2>$3{`>`}$4</$1>');
  
  fs.writeFileSync(f.replace(/\\\\/g, '/'), c);
  console.log('Restored', f);
});
