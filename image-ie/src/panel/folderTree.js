function flatten(nodes, inheritedParent = '') {
  const out = [];
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (!node || typeof node !== 'object' || node.id == null) continue;
    const nested = Array.isArray(node.children) ? node.children : Array.isArray(node.folders) ? node.folders : null;
    out.push({
      id: String(node.id),
      name: String(node.name || ''),
      kind: node.kind,
      parentId: node.parentId == null ? inheritedParent : String(node.parentId),
      nested
    });
    if (nested) out.push(...flatten(nested, String(node.id)));
  }
  return out;
}

function sortNodes(list) {
  list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true, sensitivity: 'base' }));
  for (const node of list) sortNodes(node.children);
}

export function buildFolderTree(nodes) {
  const flat = flatten(nodes).filter((item) => item.kind !== 'file');
  const byId = new Map();
  for (const item of flat) byId.set(item.id, { id: item.id, name: item.name, children: [] });
  const roots = [];
  for (const item of flat) {
    const node = byId.get(item.id);
    const parent = item.parentId ? byId.get(item.parentId) : null;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }
  sortNodes(roots);
  return { id: 'root', name: '根目录', children: roots };
}

export function findFolder(root, id) {
  if (!id || id === 'root') return root || null;
  const walk = (node) => {
    if (node.id === id) return node;
    for (const child of node.children || []) {
      const found = walk(child);
      if (found) return found;
    }
    return null;
  };
  return root ? walk(root) : null;
}

export function findFolderPath(root, id) {
  const walk = (node, trail) => {
    const path = [...trail, node.name];
    if (node.id === id) return path;
    for (const child of node.children || []) {
      const found = walk(child, path);
      if (found) return found;
    }
    return null;
  };
  const path = root ? walk(root, []) : null;
  return path ? path.join(' / ') : '';
}

export function getFolderAncestors(root, id) {
  const walk = (node, trail) => {
    const path = [...trail, node.id];
    if (node.id === id) return path;
    for (const child of node.children || []) {
      const found = walk(child, path);
      if (found) return found;
    }
    return null;
  };
  return root ? walk(root, []) || ['root'] : ['root'];
}

export function appendFolder(root, parentId, node) {
  const insert = (list) => list.map((item) => (
    item.id === parentId
      ? { ...item, children: [...(item.children || []), node] }
      : { ...item, children: insert(item.children || []) }
  ));
  return {
    ...root,
    children: parentId === 'root' ? [...(root.children || []), node] : insert(root.children || [])
  };
}

export function renameFolder(root, id, name) {
  const update = (node) => (
    node.id === id
      ? { ...node, name }
      : { ...node, children: (node.children || []).map(update) }
  );
  return update(root);
}

export function removeFolder(root, id) {
  const prune = (node) => ({
    ...node,
    children: (node.children || []).filter((child) => child.id !== id).map(prune)
  });
  return prune(root);
}

export function getFolderIds(root, id) {
  const collect = (node) => [node.id, ...(node.children || []).flatMap(collect)];
  const find = (node) => {
    if (node.id === id) return collect(node);
    for (const child of node.children || []) {
      const found = find(child);
      if (found) return found;
    }
    return null;
  };
  return find(root) || [];
}

export function getVisibleRows(root, expanded) {
  const rows = [];
  if (!root) return rows;
  const walk = (node, depth) => {
    const hasChildren = node.children.length > 0;
    rows.push({ id: node.id, name: node.name, depth, hasChildren, expanded: expanded.has(node.id) });
    if (hasChildren && expanded.has(node.id)) {
      for (const child of node.children) walk(child, depth + 1);
    }
  };
  walk(root, 0);
  return rows;
}
