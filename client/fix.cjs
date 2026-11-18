const fs = require('fs');
const path = require('path');

const directoryPath = path.join(__dirname, 'src', 'pages');

const replacements = [
  { regex: /className="responsive-grid-4"/g, replacement: 'className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6"' },
  { regex: /className="responsive-grid-3"/g, replacement: 'className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6"' },
  { regex: /className="responsive-grid-2"/g, replacement: 'className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6"' },
  { regex: /className="dashboard-stat-grid"/g, replacement: 'className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-6"' },
  { regex: /className="page-header-responsive"/g, replacement: 'className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 md:mb-6 w-full"' },
  { regex: /className="glass-card"/g, replacement: 'className="bg-white p-4 md:p-6 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 w-full overflow-hidden"' },
  { regex: /className="data-table"/g, replacement: 'className="w-full text-left border-collapse whitespace-nowrap min-w-[600px]"' },
  { regex: /className="data-table-wrapper"/g, replacement: 'className="w-full overflow-x-auto bg-white rounded-xl"' },
  { regex: /className="table-responsive"/g, replacement: 'className="w-full overflow-x-auto"' },
  { regex: /style=\{\{\s*display:\s*'flex',\s*gap:\s*'20px'\s*\}\}/g, replacement: 'className="flex flex-col md:flex-row gap-4 md:gap-5 w-full"' },
  { regex: /style=\{\{\s*display:\s*'flex',\s*gap:\s*'24px'\s*\}\}/g, replacement: 'className="flex flex-col md:flex-row gap-4 md:gap-6 w-full"' },
  { regex: /className="btn btn-primary"/g, replacement: 'className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md hover:bg-blue-700 w-full sm:w-auto transition-all"' },
  { regex: /className="btn btn-secondary"/g, replacement: 'className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:bg-slate-50 w-full sm:w-auto transition-all"' }
];

function processDirectory(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (fullPath.endsWith('.jsx')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let originalContent = content;
      for (const { regex, replacement } of replacements) {
        content = content.replace(regex, replacement);
      }
      if (content !== originalContent) {
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated: ${file}`);
      }
    }
  }
}

processDirectory(directoryPath);
console.log('✅ Global Tailwind classes injected for mobile responsiveness.');
