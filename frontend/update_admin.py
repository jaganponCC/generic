import re

with open('src/pages/SuperAdminDashboard.jsx', 'r') as f:
    content = f.read()

# 1. Remove states
content = re.sub(r'\s*const \[nurses, setNurses\] = useState\(\[\]\);', '', content)
content = re.sub(r'\s*const \[nurseAssignments, setNurseAssignments\] = useState\(\[\]\);', '', content)
content = re.sub(r'\s*const \[showCreateNurse, setShowCreateNurse\] = useState\(false\);', '', content)
content = re.sub(r'\s*const \[showAssignNurse, setShowAssignNurse\] = useState\(false\);', '', content)
content = re.sub(r'\s*const \[nurseForm, setNurseForm\] = useState\(\{[^}]+\}\);', '', content)
content = re.sub(r'\s*const \[assignForm, setAssignForm\] = useState\(\{ patient_id: \'\', nurse_id: \'\' \}\);', '', content)

# 2. Remove fetchData
content = re.sub(r'\s*fetchData\(\'/admin/nurses\',[^\)]+\),', '', content)
content = re.sub(r'\s*fetchData\(\'/admin/nurse-assignments\',[^\)]+\),', '', content)

# 3. Remove handlers
handler_nurse = r'\s*const handleCreateNurse = async \(e\) => \{.*?(?=\n\s*const handleAssignNurse = async \(\) => \{)'
content = re.sub(handler_nurse, '', content, flags=re.DOTALL)

handler_assign = r'\s*const handleAssignNurse = async \(\) => \{.*?(?=\n\s*const handleLogout = \(\) =>)'
content = re.sub(handler_assign, '', content, flags=re.DOTALL)

# 4. Remove from sidebarGroups
sidebar_nurses = r'\s*\{\s*id:\s*\'nurses\',\s*icon:[^}]+\},'
content = re.sub(sidebar_nurses, '', content)
sidebar_assignments = r'\s*\{\s*id:\s*\'nurse-assignments\',\s*icon:[^}]+\},'
content = re.sub(sidebar_assignments, '', content)

# 5. Remove views
view_nurses = r'\s*\{\/\*\s*Nurses\s*\*\/\}\s*\{view === \'nurses\' && \(\s*<Stack spacing=\{3\}>.*?(?=\n\s*\{\/\*\s*Nurse Assignments\s*\*\/\})'
content = re.sub(view_nurses, '', content, flags=re.DOTALL)

view_assignments = r'\s*\{\/\*\s*Nurse Assignments\s*\*\/\}\s*\{view === \'nurse-assignments\' && \(\s*<Stack spacing=\{3\}>.*?(?=\n\s*\{\/\*\s*Procurement\s*\*\/\})'
content = re.sub(view_assignments, '', content, flags=re.DOTALL)

# 6. Remove dialogs
dialog_nurse = r'\s*\{\/\*\s*Create Nurse Dialog\s*\*\/\}.*?(?=\n\s*\{\/\*\s*Assign Nurse Dialog\s*\*\/\})'
content = re.sub(dialog_nurse, '', content, flags=re.DOTALL)

dialog_assign = r'\s*\{\/\*\s*Assign Nurse Dialog\s*\*\/\}.*?(?=\n\s*\{\/\*\s*Create Doctor Dialog\s*\*\/\})'
content = re.sub(dialog_assign, '', content, flags=re.DOTALL)

# 7. Update Stats in useEffect
content = content.replace(', total_nurses: 0', '')

with open('src/pages/SuperAdminDashboard.jsx', 'w') as f:
    f.write(content)
