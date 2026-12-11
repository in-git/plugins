const BASE = 'http://localhost:3031';

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}

const username = 'qa' + Date.now().toString().slice(-8);
let reg = await api('/api/auth/register', { method: 'POST', body: { username, password: 'qa123456' } });
console.log('register:', reg.status, JSON.stringify(reg.json).slice(0, 120));
const token = reg.json.token;

const results = [];
const check = (label, cond, extra = '') => {
  results.push({ label, pass: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label} ${extra}`);
};

// 1. 初始为空
let r = await api('/api/user/categories', { token });
check('初始列表为空', r.status === 200 && Array.isArray(r.json) && r.json.length === 0, JSON.stringify(r.json));

// 2. 创建中文分类
r = await api('/api/user/categories', { method: 'POST', body: { name: '工作流' }, token });
const created = r.json;
check('创建分类成功', r.status === 201 && created.name === '工作流', JSON.stringify(created));

// 3. 与系统分类同名 -> 应 409
r = await api('/api/user/categories', { method: 'POST', body: { name: '写作创作' }, token });
check('与系统分类同名被拒(409)', r.status === 409, `status=${r.status} ${JSON.stringify(r.json)}`);

// 4. 与本人已有分类同名 -> 应 409
r = await api('/api/user/categories', { method: 'POST', body: { name: '工作流' }, token });
check('与本人同名被拒(409)', r.status === 409, `status=${r.status}`);

// 5. 空名 / 超长名 / 未分类
r = await api('/api/user/categories', { method: 'POST', body: { name: '   ' }, token });
check('空名被拒(400)', r.status === 400, `status=${r.status}`);
r = await api('/api/user/categories', { method: 'POST', body: { name: 'a'.repeat(21) }, token });
check('超长名被拒(400)', r.status === 400, `status=${r.status}`);
r = await api('/api/user/categories', { method: 'POST', body: { name: '未分类' }, token });
check('“未分类”被拒(400)', r.status === 400, `status=${r.status}`);

// 6. 另一个用户可以建同名分类（互不影响）
const username2 = 'qb' + Date.now().toString().slice(-8);
const reg2 = await api('/api/auth/register', { method: 'POST', body: { username: username2, password: 'qa123456' } });
const token2 = reg2.json.token;
r = await api('/api/user/categories', { method: 'POST', body: { name: '工作流' }, token: token2 });
check('另一用户可建同名分类(201)', r.status === 201, `status=${r.status} ${JSON.stringify(r.json)}`);

// 7. 重命名
r = await api(`/api/user/categories/${encodeURIComponent(created.id)}`, { method: 'PUT', body: { name: '工作流2' }, token });
check('重命名成功', r.status === 200 && r.json.name === '工作流2', JSON.stringify(r.json));

// 8. 重命名为他人已有名称 -> 409
r = await api(`/api/user/categories/${encodeURIComponent(created.id)}`, { method: 'PUT', body: { name: '写作创作' }, token });
check('重命名为系统分类被拒(409)', r.status === 409, `status=${r.status}`);

// 9. 越权：修改他人分类
const otherId = (await api('/api/user/categories', { token: token2 })).json[0].id;
r = await api(`/api/user/categories/${encodeURIComponent(otherId)}`, { method: 'PUT', body: { name: '越权' }, token });
check('改他人分类被拒(404)', r.status === 404, `status=${r.status}`);
r = await api(`/api/user/categories/${encodeURIComponent(otherId)}`, { method: 'DELETE', token });
check('删他人分类被拒(404)', r.status === 404, `status=${r.status}`);

// 10. 排序
await api('/api/user/categories', { method: 'POST', body: { name: '临时' }, token });
let list = (await api('/api/user/categories', { token })).json;
console.log('   排序前:', list.map((i) => i.name).join(','));
const ids = list.map((i) => i.id).reverse();
r = await api('/api/user/categories/reorder', { method: 'PUT', body: { ids }, token });
check('排序保存成功', r.status === 200, `status=${r.status}`);
list = (await api('/api/user/categories', { token })).json;
check('顺序已生效', list.map((i) => i.id).join(',') === ids.join(','), list.map((i) => i.name).join(','));

// 11. 非法排序参数
r = await api('/api/user/categories/reorder', { method: 'PUT', body: { ids: ['nonexistent'] }, token });
check('非法排序参数被拒(400)', r.status === 400, `status=${r.status}`);

// 12. 未登录访问
r = await api('/api/user/categories');
check('未登录被拒(401)', r.status === 401, `status=${r.status}`);

// 13. 删除分类 -> 同步移除自己卡片上的该标签
r = await api('/api/user/prompts', {
  method: 'POST',
  body: {
    title: 'QA 测试卡片',
    description: '',
    coverQuote: 'QA',
    promptContent: '内容',
    categories: ['工作流2', '写作创作'],
  },
  token,
});
check('创建卡片成功', r.status === 201, `status=${r.status} ${JSON.stringify(r.json).slice(0, 150)}`);
const cardId = r.json?.id;

const targetId = list.find((i) => i.name === '工作流2')?.id ?? created.id;
r = await api(`/api/user/categories/${encodeURIComponent(targetId)}`, { method: 'DELETE', token });
check('删除分类成功', r.status === 200, `status=${r.status} ${JSON.stringify(r.json)}`);

r = await api('/api/prompts?scope=mine', { token });
const raw = r.json?.items ?? r.json ?? [];
const list2 = Array.isArray(raw) ? raw : Object.values(raw).flat();
const card = list2.find((c) => c.id === cardId);
console.log('   卡片分类（删除后）:', JSON.stringify(card?.categories));
check('删除分类后卡片标签已同步移除', card && !card.categories.includes('工作流2'), JSON.stringify(card?.categories));
check('删除分类不影响其他标签', card && card.categories.includes('写作创作'), JSON.stringify(card?.categories));

// 清理
if (cardId) await api(`/api/user/prompts/${encodeURIComponent(cardId)}`, { method: 'DELETE', token });

const failed = results.filter((x) => !x.pass);
console.log(`\n结果: ${results.length - failed.length}/${results.length} 通过`);
if (failed.length) console.log('失败项:', failed.map((f) => f.label));
