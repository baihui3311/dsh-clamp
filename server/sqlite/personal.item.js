// server/sqlite/personal.item.js —— 个人版工装夹具「基础资料页」（16 类 item 台账）
import { ITEM_BIZ_REFS, BILL_TABLE_NAMES } from './personal.pages.js'

export const ITEM_DEFS = {
  CLPType: { strFunc: 'CLPType', name: '工装夹具类型' },
  CLPPartClass: { strFunc: 'CLPPartClass', name: '工装夹具部件分类' },
  CLPLocation: { strFunc: 'CLPLocation', name: '存放库位' },
  CLPGroup: { strFunc: 'CLPGroup', name: '工装夹具组' },
  CLPChkItemType: { strFunc: 'CLPChkItemType', name: '点检项目类型' },
  CLPMainItemType: { strFunc: 'CLPMainItemType', name: '保养项目类型' },
  CLPSupplier: { strFunc: 'CLPSupplier', name: '供应商' },
  CLPCustomer: { strFunc: 'CLPCustomer', name: '客户' },
  CLPDept: { strFunc: 'CLPDept', name: '车间/部门' },
  CLPProdLine: { strFunc: 'CLPProdLine', name: '生产中心' },
  CLPStock: { strFunc: 'CLPStock', name: '仓库' },
  CLPEmployee: { strFunc: 'CLPEmployee', name: '人员' },
  CLPUnit: { strFunc: 'CLPUnit', name: '计量单位' },
  CLPCurrency: { strFunc: 'CLPCurrency', name: '币别' },
  CLPPosition: { strFunc: 'CLPPosition', name: '岗位/角色' },
  CLPOrg: { strFunc: 'CLPOrg', name: '组织' },
}

export const isItemStrFunc = (strFunc) => Object.prototype.hasOwnProperty.call(ITEM_DEFS, String(strFunc))
export const GLOBAL_ITEM_TYPES = new Set(['CLPOrg', 'CLPUnit', 'CLPCurrency'])
export const isGlobalItemType = (t) => GLOBAL_ITEM_TYPES.has(String(t))

function itemHeadCol(name) {
  return {
    name, field: name, title: name, width: 100, fix: '',
    contentTip: true, must: false, edit: false, hide: false,
    valueType: 'System.String', fitWidth: false,
  }
}

export function getItemList(db, strFunc, filterForm = null, curOrg = '') {
  const def = ITEM_DEFS[String(strFunc)]
  if (!def) return { ok: false, strFunc, message: `未知或未接入的基础资料类别：${String(strFunc)}` }
  const scoped = !isGlobalItemType(def.strFunc)
  const where = ['FItemType = ?', 'deleted_at IS NULL']
  const params = [def.strFunc]
  if (scoped && curOrg) { where.push("(FORGID = '' OR FORGID IS NULL OR FORGID = ?)"); params.push(curOrg) }
  const ff = filterForm && typeof filterForm === 'object' ? filterForm : null
  if (ff) {
    const fn = ff.fnumber == null ? '' : String(ff.fnumber)
    const nm = ff.fname == null ? '' : String(ff.fname)
    if (fn !== '') { where.push('FNumber LIKE ?'); params.push(`%${fn}%`) }
    if (nm !== '') { where.push('FName LIKE ?'); params.push(`%${nm}%`) }
  }
  const rows = db
    .prepare(`select FID, FNumber, FName, FStatus, FIsRoot, FParentNumber, FORGID from T_CLP_Item where ${where.join(' AND ')} order by FNumber`)
    .all(...params)
  const data = rows.map((r) => {
    const o = {
      代码: r.FNumber == null ? '' : String(r.FNumber),
      名称: r.FName == null ? '' : String(r.FName),
      自增列: String(r.FID),
      状态: Number(r.FStatus) === 0 ? '启用' : '禁用',
      是否组: Number(r.FIsRoot) === 1 ? '是' : '否',
      上级组代码: r.FParentNumber == null ? '0' : String(r.FParentNumber),
      上级组: '',
    }
    if (scoped) o['使用组织'] = r.FORGID == null ? '' : String(r.FORGID)
    return o
  })
  const basic = { ftype: def.strFunc, ftypename: def.name, fid: '', fname: def.name }
  const head = [itemHeadCol('代码'), itemHeadCol('名称'), itemHeadCol('状态'), ...(scoped ? [itemHeadCol('使用组织')] : [])]
  return { ok: true, head, data, totalCount: data.length, firstGroup: '0', basic, meta: { basic } }
}

function itemBizRefMsg(db, ftype, name) {
  if (!name) return ''
  const hits = []
  for (const ref of ITEM_BIZ_REFS[ftype] || []) {
    const sql = ref.head
      ? `select count(*) c from ${ref.table} e join ${ref.head} h on h.FInterID = e.FInterID where e.${ref.col} = ? and h.deleted_at is null`
      : `select count(*) c from ${ref.table} where ${ref.col} = ? and deleted_at is null`
    const n = Number(db.prepare(sql).get(name).c)
    if (n > 0) hits.push(`${BILL_TABLE_NAMES[ref.head || ref.table] || ref.table}(${n}条)`)
  }
  return hits.length ? `「${name}」已被业务单据引用（${hits.join('、')}），不能删除` : ''
}

export function itemOperate(db, body = {}, curOrg = '') {
  const ftype = String(body.FItemType || body.strFunc || body.ftype || '').trim()
  const def = ITEM_DEFS[ftype]
  if (!def) return { ok: false, message: `未知基础资料类别：${ftype}` }
  const fobj = body.Form && typeof body.Form === 'object' && !Array.isArray(body.Form) ? body.Form : {}
  const op = String(body.FOperType || body.op || body.action || body.operType || '').toLowerCase()
  const fid = Number(fobj['自增列'] ?? body.FID ?? body.fid ?? body.id ?? 0)
  const fnumber = String(fobj.fnumber ?? fobj['代码'] ?? body.FNumber ?? body.fnumber ?? body['代码'] ?? '').trim()
  const fname = String(fobj.fname ?? fobj['名称'] ?? body.FName ?? body.fname ?? body['名称'] ?? '').trim()
  const isRoot = (op === 'addgroups' || Number(body.FIsRoot ?? 0)) ? 1 : 0
  const parentNo = String(fobj.groupnumber ?? body.FParentNumber ?? '0').trim() || '0'
  const org = isGlobalItemType(ftype) ? '' : String(curOrg || '')

  if (op === 'add' || op === 'addgroups' || op === 'insert' || op === 'create' || (!op && !fid)) {
    if (!fnumber) return { ok: false, message: '代码不能为空' }
    if (!fname) return { ok: false, message: '名称不能为空' }
    const dup = db.prepare('select FID from T_CLP_Item where FItemType = ? and FNumber = ? and deleted_at is null').get(ftype, fnumber)
    if (dup) return { ok: false, message: `代码「${fnumber}」已存在` }
    const r = db.prepare('insert into T_CLP_Item(FItemType, FNumber, FName, FStatus, FIsRoot, FParentNumber, FORGID) values (?,?,?,0,?,?,?)')
      .run(ftype, fnumber, fname, isRoot, parentNo, org)
    return { ok: true, id: Number(r.lastInsertRowid), message: '新增成功' }
  }
  const cur = fid ? db.prepare('select * from T_CLP_Item where FID = ? and FItemType = ? and deleted_at is null').get(fid, ftype) : null
  if (!cur) return { ok: false, message: '基础资料记录不存在或已删除' }

  if (op === 'edit' || op === 'update' || op === 'save') {
    if (!fnumber) return { ok: false, message: '代码不能为空' }
    if (!fname) return { ok: false, message: '名称不能为空' }
    const dup = db.prepare('select FID from T_CLP_Item where FItemType = ? and FNumber = ? and FID <> ? and deleted_at is null').get(ftype, fnumber, fid)
    if (dup) return { ok: false, message: `代码「${fnumber}」已存在` }
    db.prepare("update T_CLP_Item set FNumber = ?, FName = ?, FIsRoot = ?, FParentNumber = ?, FModifyTime = datetime('now','localtime') where FID = ?")
      .run(fnumber, fname, isRoot, parentNo, fid)
    return { ok: true, id: fid, message: '修改成功' }
  }
  if (op === 'disable' || op === 'ban' || op === 'forbid') {
    db.prepare("update T_CLP_Item set FStatus = 1, FModifyTime = datetime('now','localtime') where FID = ?").run(fid)
    return { ok: true, id: fid, message: '已禁用' }
  }
  if (op === 'enable' || op === 'unban' || op === 'start') {
    db.prepare("update T_CLP_Item set FStatus = 0, FModifyTime = datetime('now','localtime') where FID = ?").run(fid)
    return { ok: true, id: fid, message: '已启用' }
  }
  if (op === 'delete' || op === 'del' || op === 'remove') {
    const why = itemBizRefMsg(db, ftype, String(cur.FName || ''))
    if (why) return { ok: false, message: why }
    db.prepare("update T_CLP_Item set deleted_at = datetime('now','localtime'), FModifyTime = datetime('now','localtime') where FID = ?").run(fid)
    return { ok: true, id: fid, message: '已删除' }
  }
  return { ok: false, message: `不支持的基础资料操作：${op}` }
}
