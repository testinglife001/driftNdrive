from pathlib import Path
path = Path(r'E:/audwit/coding dj-react/djreact-driftNdrive/myproject/frontend/src/pages/social/MediaLibrary.jsx')
lines = path.read_text().splitlines()
start = next(i for i,l in enumerate(lines) if 'div className= flex gap-2 items-center' in l)
end = start
while end < len(lines) and lines[end].strip() != '</div>':
    end += 1
end_line = end
new_block = [
'          <div className=flex gap-2 items-center>',
'            <input',
'              type=text',
'              placeholder=New folder',
'              value={newFolderName}',
'              onChange={(e) => setNewFolderName(e.target.value)}',
'              className=px-3 py-2 rounded-xl border border-gray-200 text-xs',
'            />',
'            <Button',
'              variant=secondary',
'              size=sm',
'              onClick={async () => {',
'                if (!newFolderName.trim()) return;',
'                await socialApi.createMediaFolder({ name: newFolderName.trim() });',
'                setNewFolderName(,);',
' fetchFolders();',
' }}',
' >',
' Create Folder',
' </Button>',
' </div>'
]
new_lines = lines[:start] + new_block + lines[end_line+1:]
path.write_text('\n'.join(new_lines))
