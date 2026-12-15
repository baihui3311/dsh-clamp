// server/index.js —— AI工装夹具管理·个人版 Host 入口与 HTTP 路由层（/m10-clamp-personal/api/*）
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs'
import os from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PersonalClampAdapter, mimeOf } from './sqlite/adapter.js'
import { buildFilterMeta, buildBillInit, buildDataHead, NUMERIC_METAKEYS } from './sqlite/personal.schema.js'
import {
  PAGE_DEFS, isPageStrFunc, numericMetaKeys, buildPageFilterMeta,
  buildPageBillInit, buildPageDataHead, auditableColOf,
} from './sqlite/personal.pages.js'
import { isItemStrFunc } from './sqlite/personal.item.js'
import { buildPushNextRow } from './sqlite/personal.push.js'
import { isReportStrFunc, buildReportFilterMeta, runReport, runReportDetail } from './sqlite/personal.report.js'
import {
  getAiConfig, saveAiConfig, analyzeWithAi,
  getAiBehaviorSettings, saveAiBehaviorSettings,
  listMemories, saveMemory, deleteMemory, clearMemories, importMemoriesBulk,
  listKbDocs, createKbDoc, createKbFromChat, toggleKbDoc, deleteKbDoc, getKbDocChunks, searchKbChunks,
  listSkills, saveSkill, deleteSkill,
} from './sqlite/personal.ai.js'
import { registerPersonalTools } from './sqlite/personal.tools.js'
import { registerPromoRoutes } from './promo/promo.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const PKG = JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8'))

export const name = PKG.name
export const inject = ['tools']

export const PAGE_GROUPS = [
  {
    key: 'cg090',
    name: '基础资料',
    pages: [
      { name: '工装夹具类型', fNumber: '210180090001', strFunc: 'CLPType', form: 'item' },
      { name: '工装夹具部件分类', fNumber: '210180090002', strFunc: 'CLPPartClass', form: 'item' },
      { name: '存放库位', fNumber: '210180090003', strFunc: 'CLPLocation', form: 'item' },
      { name: '工装夹具组', fNumber: '210180090004', strFunc: 'CLPGroup', form: 'item' },
      { name: '供应商', fNumber: '210180090005', strFunc: 'CLPSupplier', form: 'item' },
      { name: '客户', fNumber: '210180090006', strFunc: 'CLPCustomer', form: 'item' },
      { name: '车间/部门', fNumber: '210180090007', strFunc: 'CLPDept', form: 'item' },
      { name: '生产中心', fNumber: '210180090008', strFunc: 'CLPProdLine', form: 'item' },
      { name: '仓库', fNumber: '210180090009', strFunc: 'CLPStock', form: 'item' },
      { name: '人员', fNumber: '210180090010', strFunc: 'CLPEmployee', form: 'item' },
      { name: '计量单位', fNumber: '210180090011', strFunc: 'CLPUnit', form: 'item' },
      { name: '币别', fNumber: '210180090012', strFunc: 'CLPCurrency', form: 'item' },
      { name: '岗位/角色', fNumber: '210180090013', strFunc: 'CLPPosition', form: 'item' },
      { name: '点检项目类型', fNumber: '210180090014', strFunc: 'CLPChkItemType', form: 'item' },
      { name: '保养项目类型', fNumber: '210180090015', strFunc: 'CLPMainItemType', form: 'item' },
      { name: '组织', fNumber: '210180090016', strFunc: 'CLPOrg', form: 'item' },
    ],
  },
  {
    key: 'cg100',
    name: '工装夹具管理',
    pages: [
      { name: '工装夹具档案', fNumber: '203301', strFunc: '203301', form: 'dp', p0: true },
      { name: '工装夹具部件档案', fNumber: '203302', strFunc: '203302', form: 'dp', p0: true },
      { name: '工装夹具备件档案', fNumber: '203303', strFunc: '203303', form: 'dp', p0: true },
    ],
  },
  {
    key: 'cg120',
    name: '点检管理基础资料',
    pages: [
      { name: '工装夹具点检项目', fNumber: '210180120002', strFunc: '203310', form: 'dp' },
      { name: '工装夹具点检方案', fNumber: '210180120003', strFunc: '203311', form: 'dp' },
    ],
  },
  {
    key: 'cg110',
    name: '点检管理',
    pages: [
      { name: '工装夹具点检任务单', fNumber: '203314', strFunc: '203314', form: 'dp' },
      { name: '工装夹具点检记录', fNumber: '203316', strFunc: '203316', form: 'dp' },
    ],
  },
  {
    key: 'cg140',
    name: '保养管理基础资料',
    pages: [
      { name: '工装夹具保养项目', fNumber: '210180140002', strFunc: '203320', form: 'dp' },
      { name: '工装夹具保养方案', fNumber: '210180140003', strFunc: '203321', form: 'dp' },
    ],
  },
  {
    key: 'cg130',
    name: '保养管理',
    pages: [
      { name: '工装夹具保养任务单', fNumber: '203324', strFunc: '203324', form: 'dp' },
      { name: '工装夹具保养记录', fNumber: '203326', strFunc: '203326', form: 'dp' },
    ],
  },
  {
    key: 'cg150',
    name: '维修管理',
    pages: [
      { name: '工装夹具报修单', fNumber: '203330', strFunc: '203330', form: 'dp' },
      { name: '工装夹具维修任务单', fNumber: '203331', strFunc: '203331', form: 'dp' },
      { name: '工装夹具维修记录', fNumber: '203333', strFunc: '203333', form: 'dp' },
    ],
  },
  {
    key: 'cg180',
    name: '业务处理',
    pages: [
      { name: '工装夹具领用记录单', fNumber: '203342', strFunc: '203342', form: 'dp' },
      { name: '工装夹具归还记录单', fNumber: '203343', strFunc: '203343', form: 'dp' },
      { name: '工装夹具使用汇报单', fNumber: '203349', strFunc: '203349', form: 'dp' },
      { name: '工装夹具盘点记录单', fNumber: '203351', strFunc: '203351', form: 'dp' },
      { name: '工装夹具报废单', fNumber: '203346', strFunc: '203346', form: 'dp' },
    ],
  },
  {
    key: 'cg190',
    name: '报表分析',
    pages: [
      { name: '工装夹具履历', fNumber: '210180190001', strFunc: 'F002', form: 'reportmulti' },
      { name: '日、周、月工装夹具使用情况统计', fNumber: '210180190002', strFunc: 'F012', form: 'report' },
      { name: '工装夹具日常业务处理记录', fNumber: '210180190003', strFunc: 'F011', form: 'report' },
      { name: '月度工装夹具保养计划执行情况统计', fNumber: '210180190004', strFunc: 'F013', form: 'report' },
      { name: '工装夹具（保养、维修）周人员任务分配执行统计', fNumber: '210180190005', strFunc: 'F014', form: 'reportmulti' },
      { name: '近12个月工装夹具故障次数统计', fNumber: '210180190006', strFunc: 'F001', form: 'reportmulti' },
      { name: '工装夹具现存报废预测', fNumber: '210180190007', strFunc: 'F015', form: 'report' },
      { name: '工装夹具领用记录', fNumber: '210180190008', strFunc: 'F007', form: 'report' },
      { name: '工装夹具归还记录', fNumber: '210180190009', strFunc: 'F008', form: 'report' },
      { name: '工装夹具点检记录', fNumber: '210180190010', strFunc: 'F003', form: 'report' },
      { name: '工装夹具保养记录', fNumber: '210180190011', strFunc: 'F004', form: 'report' },
      { name: '工装夹具报修记录', fNumber: '210180190012', strFunc: 'F005', form: 'report' },
      { name: '工装夹具维修记录', fNumber: '210180190013', strFunc: 'F006', form: 'report' },
      { name: '工装夹具盘点记录', fNumber: '210180190014', strFunc: 'F010', form: 'report' },
      { name: '工装夹具寿命记录', fNumber: '210180190015', strFunc: 'F009', form: 'report' },
    ],
  },
]

function json(res, status, obj) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(obj))
}

function readBody(req, limit = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    req.on('data', (c) => {
      total += c.length
      if (total > limit) { reject(new Error('请求体过大')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) return resolve({})
      try { resolve(JSON.parse(raw)) } catch { resolve({}) }
    })
    req.on('error', reject)
  })
}

function normalizeFormArray(list, numericKeys) {
  const out = {}
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || item.name == null) continue
    const k = String(item.name)
    const v = item.value
    if (v === '' && numericKeys.has(k)) continue
    out[k] = v
  }
  return out
}

// 本机登录账户名（对齐模具个人版方案A）：离线/账号服务缺失时 /user、/pages 与新单据 FCreater 的回落来源。
// os.userInfo() 属 Node 内置零依赖；异常/空值如实回落「本机用户」，不伪造用户名。
const LOCAL_USER = (() => {
  try {
    const u = os.userInfo().username
    return u ? u.charAt(0).toUpperCase() + u.slice(1) : '本机用户'
  } catch {
    return '本机用户'
  }
})()
// 操作员名解析（Harness 登录账号优先，逐字对齐模具个人版 makeOperator）：
// 显示规则与宿主账号菜单一致，name 为空时取 contact；watch(..., true) 即时感知身份变化；
// 服务缺失/未登录/离线/异常时回落本机用户。deepseekAccount 非本包静态 inject，必须用 ctx.inject 动态获取。
function makeOperator(ctx) {
  let opName = '', inflight = null, forced = null, inflightForce = false, inflightEpoch = 0, lastTry = 0, acct = null, watching = false, epoch = 0
  const lifetime = new AbortController()
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const identityOf = (profile) => {
    if (!profile || profile.status !== 'ready' || !profile.value) return ''
    return [profile.value.name, profile.value.contact]
      .map((value) => String(value == null ? '' : value).trim())
      .find(Boolean) || ''
  }
  async function startRefresh(force) {
    if (!acct || typeof acct.getProfile !== 'function') return
    const now = Date.now()
    if (!force && now - lastTry < 15000) return
    lastTry = now
    const requestEpoch = epoch
    const request = (async () => {
      try {
        const profile = await acct.getProfile({ version: String(PKG.version || '0.0.0'), locale: 'zh-CN', timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 })
        if (requestEpoch !== epoch) return
        if (profile === null) opName = ''
        else if (profile && profile.status === 'ready') opName = identityOf(profile)
      } catch { /* 离线/未登录：保留最近一次成功值，等待 watch 或下次刷新 */ }
    })()
    inflight = request
    inflightForce = force
    inflightEpoch = requestEpoch
    try { await request } finally { if (inflight === request) { inflight = null; inflightForce = false } }
  }
  function refresh(force) {
    if (!inflight) return startRefresh(force)
    if (!force || (inflightForce && inflightEpoch === epoch)) return inflight
    if (forced) return forced
    // 强制刷新与在途普通查询合并：旧查询结束后所有等待者共享一次新查询。
    forced = inflight.then(() => startRefresh(true)).finally(() => { forced = null })
    return forced
  }
  function watchIdentity() {
    if (watching || !acct || typeof acct.watch !== 'function') return
    watching = true
    void (async () => {
      try {
        for await (const update of acct.watch(lifetime.signal, true)) {
          if (lifetime.signal.aborted) break
          epoch += 1
          if (!update || !update.state || update.state.status !== 'credential-stored') {
            opName = ''
            continue
          }
          if (update.type === 'credentials-changed') opName = ''
          await refresh(true)
        }
      } catch { /* 服务关闭/连接中断：保留节流与有界等待兜底 */ }
    })()
  }
  try {
    if (ctx && typeof ctx.inject === 'function') {
      ctx.inject(['deepseekAccount'], (scope) => {
        acct = scope.deepseekAccount
        void refresh(true)
        watchIdentity()
      })
    }
  } catch { /* mock/无该服务：使用回落值 */ }
  if (ctx && typeof ctx.effect === 'function') ctx.effect(() => () => lifetime.abort())
  return {
    current() { return opName || LOCAL_USER },
    async ensure(timeoutMs = 2000, force = false) {
      const deadline = Date.now() + Math.max(0, Number(timeoutMs) || 0)
      await Promise.race([refresh(force), sleep(Math.max(1, deadline - Date.now()))])
      if (opName) return opName
      while (Date.now() < deadline) {
        await sleep(100)
        await Promise.race([refresh(false), sleep(Math.max(1, deadline - Date.now()))])
        if (opName) return opName
      }
      return opName || LOCAL_USER
    },
  }
}

export function createRoutes(adapter, prefix = '/m10-clamp-personal/api', operator = { current: () => LOCAL_USER, ensure: async () => LOCAL_USER }) {
  const routes = {}

  routes[`${prefix}/version`] = async (_req, res) => json(res, 200, {
    ok: true,
    name: PKG.name,
    version: PKG.version,
    runningVersion: String(PKG.version),
    edition: 'personal',
    schemaVersion: adapter.schemaVersion(),
    hostTz: (() => { try { return String(Intl.DateTimeFormat().resolvedOptions().timeZone || '') } catch { return '' } })(),
  })
  routes[`${prefix}/update-check`] = async (_req, res) => json(res, 200, { ok: true, hasUpdate: false, current: PKG.version, latest: PKG.version })
  routes[`${prefix}/user`] = async (_req, res) => json(res, 200, { ok: true, user: { name: await operator.ensure(2000) }, mode: 'personal' })
  routes[`${prefix}/pages`] = async (_req, res) => json(res, 200, {
    ok: true,
    edition: 'personal',
    moduleKey: 'clamp',
    user: { name: await operator.ensure() },
    org: adapter.orgPayload(),
    groups: PAGE_GROUPS,
  })

  routes[`${prefix}/org`] = async (req, res) => {
    if (req.method === 'POST') {
      const b = await readBody(req)
      const orgsAll = adapter.listActiveOrgs()
      const byId = b.id != null ? orgsAll.find((o) => String(o.FID) === String(b.id)) : null
      const org = byId ? String(byId.FName) : String(b.org || b.orgName || b.name || '').trim()
      if (org) { adapter.setSessionOrg(org); adapter.setSetting('org.current', org) }
    }
    return json(res, 200, { ok: true, current: adapter.curOrg(), orgs: adapter.orgRows() })
  }

  routes[`${prefix}/filter`] = async (req, res) => {
    const b = await readBody(req)
    const sf = String(b.strFunc || '203301')
    if (isReportStrFunc(sf)) return json(res, 200, buildReportFilterMeta(sf))
    const ctx = { ...adapter.pageDropdownCtx(), dictOptions: adapter.getDictOptions(), clpNumbers: adapter.clpNumbers(), curOrgName: adapter.curOrgName() }
    if (sf === '203301') return json(res, 200, { ...buildFilterMeta(sf, ctx.dictOptions, ctx.itemOptions, ctx.curOrgName), auditable: auditableColOf(sf) !== '' })
    if (isPageStrFunc(sf)) return json(res, 200, { ...buildPageFilterMeta(sf, ctx), auditable: auditableColOf(sf) !== '' })
    return json(res, 200, { ok: false, strFunc: sf, message: `未知页面 strFunc：${sf}` })
  }

  routes[`${prefix}/billinit`] = async (req, res) => {
    const b = await readBody(req)
    const sf = String(b.strFunc || '203301')
    const ctx = { ...adapter.pageDropdownCtx(), dictOptions: adapter.getDictOptions(), clpNumbers: adapter.clpNumbers(), curOrgName: adapter.curOrgName() }
    const val = sf === '203301'
      ? buildBillInit(sf, ctx.dictOptions, ctx.itemOptions, ctx.curOrgName)
      : isPageStrFunc(sf)
        ? buildPageBillInit(sf, ctx)
        : null
    if (!val) return json(res, 200, { ok: false, message: `未知页面 strFunc：${sf}` })
    return json(res, 200, { ok: true, strFunc: sf, value: { ...val, auditable: auditableColOf(sf) !== '' }, desc: '', message: '' })
  }

  routes[`${prefix}/data`] = async (req, res) => {
    const b = await readBody(req)
    const sf = String(b.strFunc || '203301')
    const q = { keyword: b.keyword || '', page: Number(b.currentPage || b.page || 1), pageSize: Number(b.pageSize || 20), FilterList: b.FilterList || [], filterForm: b.filterForm || {} }
    if (sf === '203301') {
      const r = adapter.listClamps(q)
      return json(res, 200, { ok: true, head: buildDataHead(), data: r.head, totalCount: r.totalCount, message: '' })
    }
    if (isPageStrFunc(sf)) {
      const r = adapter.listPage(sf, q)
      return json(res, 200, { ok: true, head: buildPageDataHead(sf), data: r.head, totalCount: r.totalCount, message: '' })
    }
    return json(res, 200, { ok: false, message: `未知页面 strFunc：${sf}` })
  }

  routes[`${prefix}/detail`] = async (req, res) => {
    const b = await readBody(req)
    const sf = String(b.strFunc || '203301')
    const cur = b.CurrentRow && typeof b.CurrentRow === 'object' ? b.CurrentRow : {}
    const id = Number(cur['单据内码'] ?? cur.FInterID ?? b.id ?? b.FID ?? b.FInterID ?? 0)
    if (sf === '203301') {
      const row = id ? adapter.getClamp(id) : null
      if (!row) return json(res, 200, { ok: false, strFunc: sf, desc: '', message: '工装夹具档案不存在或已删除' })
      const head0 = {
        FInterID: id,
        FStatus: String(row.FStatus ?? '0'),
        FCloseStatus: '0',
        FBillNo: String(row['工装夹具编号'] ?? ''),
        FCreater: row.FCreater ?? row['制单人'] ?? '',
        FCreateDate: row['创建时间'] ?? '',
        ...row,
      }
      return json(res, 200, { ok: true, strFunc: sf, head: head0, H: [head0], value: { head: [head0], H: [head0], displayMap: [], FileList: [] }, desc: '', message: '' })
    }
    if (isPageStrFunc(sf)) {
      const row = id ? adapter.getPage(sf, id) : null
      if (!row) return json(res, 200, { ok: false, strFunc: sf, desc: '', message: '单据不存在或已删除' })
      const head0 = {
        FInterID: id,
        FStatus: String(row.FStatus ?? '0'),
        FCloseStatus: '0',
        FBillNo: String(row['单据编号'] ?? row['部件编号'] ?? row['备件编号'] ?? row['报修单号'] ?? ''),
        FCreater: row.FCreater ?? row['制单人'] ?? '',
        FCreateDate: row['创建时间'] ?? '',
        ...row,
      }
      const bodies = adapter.getPageBodies(sf, id)
      return json(res, 200, { ok: true, strFunc: sf, head: head0, H: [head0], ...bodies, value: { head: [head0], H: [head0], ...bodies, displayMap: [], FileList: [] }, desc: '', message: '' })
    }
    return json(res, 200, { ok: false, message: `未知页面 strFunc：${sf}` })
  }

  routes[`${prefix}/save`] = async (req, res) => {
    try {
      const b = await readBody(req)
      const sf = String(b.strFunc || '203301')
      const numKeys = sf === '203301' ? NUMERIC_METAKEYS : numericMetaKeys(sf)
      const dataObj = b.Data && typeof b.Data === 'object' ? b.Data : null
      let headObj = {}
      let imageB64 = String(b.FImage || '')
      let imageThumbB64 = String(b.FThumbImage || '')
      let imageDelete = Boolean(b.FDeleteImage)

      if (dataObj && Array.isArray(dataObj.head)) {
        for (const it of dataObj.head) {
          if (!it || it.FField == null) continue
          const k = String(it.FField)
          const v = it.FValue == null ? '' : String(it.FValue)
          if (v === '' && numKeys.has(k)) continue
          headObj[k] = v
          if (String(it.FDataType || '') === 'Image' && it.FImage) {
            imageB64 = String(it.FImage)
            if (it.FThumbImage) imageThumbB64 = String(it.FThumbImage)
          }
          if (String(it.FDataType || '') === 'Image' && it.FDeleteImage) imageDelete = true
        }
      } else if (Array.isArray(b.H)) {
        headObj = normalizeFormArray(b.H, numKeys)
      } else if (b.head && typeof b.head === 'object') {
        headObj = { ...b.head }
      } else if (b.form && typeof b.form === 'object') {
        headObj = { ...b.form }
      }

      const finterid = Number((dataObj && dataObj.FInterID) ?? b.id ?? b.FID ?? b.FInterID ?? headObj['单据内码'] ?? 0) || 0
      headObj['单据内码'] = finterid || ''
      if (imageB64 !== '' && !mimeOf(Buffer.from(imageB64, 'base64'))) {
        return json(res, 200, { ok: false, strFunc: sf, desc: '', message: '无法识别的图片格式（PNG/JPEG/GIF/BMP/WEBP 之外不支持）' })
      }
      delete headObj.FCreater
      delete headObj.FCreateDate
      delete headObj['制单人']
      delete headObj['创建时间']
      if (!finterid) headObj.FCreater = await operator.ensure(2000)

      if (sf === '203301') {
        const r = adapter.saveClamp(headObj)
        if (imageB64 !== '') adapter.saveImage(r.id, { FImage: imageB64, FThumbImage: imageThumbB64, isCover: true })
        else if (imageDelete) adapter.deleteImage(r.id)
        const saved = adapter.getClamp(r.id)
        const codeVal = saved ? String(saved['工装夹具编号'] ?? '') : ''
        return json(res, 200, {
          ok: true, strFunc: sf, value: String(r.id), id: r.id, FInterID: r.id, mode: r.mode, head: saved,
          desc: `单据编号${codeVal}`, message: '',
          result: { FInterID: r.id, FBillNo: codeVal, FCreater: saved ? (saved.FCreater ?? '') : '', FCreateDate: saved ? (saved['创建时间'] ?? '') : '', FileList: [] },
        })
      }
      if (isPageStrFunc(sf)) {
        let bodies = null
        if (dataObj && Array.isArray(dataObj.bodyArr) && dataObj.body && typeof dataObj.body === 'object') {
          bodies = {}
          for (const tab of dataObj.bodyArr) {
            const t = String(tab)
            if (Array.isArray(dataObj.body[t])) bodies[t] = dataObj.body[t]
          }
          if (!Object.keys(bodies).length) bodies = null
        } else {
          const def = PAGE_DEFS[sf]
          const tmp = {}
          for (const tab of def.bodies || []) {
            const rawRows = b[tab.tab] ?? (b.bodies && b.bodies[tab.tab])
            if (Array.isArray(rawRows)) tmp[tab.tab] = rawRows.map((rr) => (Array.isArray(rr) ? normalizeFormArray(rr, new Set()) : rr))
          }
          if (Object.keys(tmp).length) bodies = tmp
        }
        const r = adapter.savePage(sf, headObj, bodies)
        const saved = adapter.getPage(sf, r.id)
        const codeVal = saved ? String(saved['单据编号'] ?? saved['部件编号'] ?? saved['备件编号'] ?? saved['报修单号'] ?? '') : ''
        return json(res, 200, {
          ok: true, strFunc: sf, value: String(r.id), id: r.id, FInterID: r.id, FBillNo: codeVal, mode: r.mode, head: saved,
          desc: `单据编号${codeVal}`, message: '',
          result: { FInterID: r.id, FBillNo: codeVal, FCreater: saved ? (saved.FCreater ?? '') : '', FCreateDate: saved ? (saved['创建时间'] ?? '') : '', FileList: [] },
        })
      }
      return json(res, 200, { ok: false, message: `未知页面 strFunc：${sf}` })
    } catch (e) {
      return json(res, 200, { ok: false, message: String(e?.message || e) })
    }
  }

  routes[`${prefix}/billstatus`] = async (req, res) => {
    try {
      const b = await readBody(req)
      const sf = String(b.strFunc || '203301')
      const d = b.Data && typeof b.Data === 'object' ? b.Data : {}
      const target = String(d.TargetStatus ?? b.TargetStatus ?? b.targetStatus ?? '')
      const rawIds = Array.isArray(d.fids)
        ? d.fids
        : (Array.isArray(b.ids) ? b.ids : (b.id != null ? [b.id] : (b.FInterID != null ? [b.FInterID] : [])))
      const ids = rawIds.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0)
      const op = String(b.op || b.action || '').toLowerCase()
      const isDel = op === 'delete' || target === 'delete' || target === '2' || target === '-1'
      if (!ids.length) return json(res, 200, { ok: false, strFunc: sf, message: '未选中数据行（需要单据内码）' })
      if (isDel) {
        const blocked = ids.map((id) => adapter.deleteBlockReason(sf, id)).filter((x) => x.kind !== 'ok')
        if (blocked.length) return json(res, 200, { ok: false, strFunc: sf, message: blocked[0].msg })
        for (const id of ids) {
          if (sf === '203301') adapter.deleteClamp(id)
          else adapter.deletePage(sf, id)
        }
      } else {
        if (target !== '5' && target !== '1') return json(res, 200, { ok: false, strFunc: sf, message: `个人版不支持该状态操作（${target}）` })
        const blocked = ids.map((id) => adapter.statusBlockReason(sf, id, target)).filter((x) => x.kind !== 'ok')
        if (blocked.length) return json(res, 200, { ok: false, strFunc: sf, message: blocked[0].msg })
        for (const id of ids) adapter.setBillStatus(sf, id, target, operator.current())
      }
      return json(res, 200, { ok: true, strFunc: sf, count: ids.length, value: '', desc: '', message: '' })
    } catch (e) {
      return json(res, 200, { ok: false, message: String(e?.message || e) })
    }
  }

  routes[`${prefix}/pushdo`] = async (req, res) => {
    try {
      const b = await readBody(req)
      const sf = String(b.strFunc || '203301')
      const rows = Array.isArray(b.Rows) ? b.Rows : []
      const firstRow = rows[0] && typeof rows[0] === 'object' ? rows[0] : {}
      const firstFid = Number(firstRow['单据内码'] ?? firstRow.FInterID ?? b.id ?? 0)
      if (auditableColOf(sf) !== '' && firstFid > 0 && adapter.getBillStatus(sf, firstFid) !== '1') {
        return json(res, 200, { ok: false, strFunc: sf, desc: '', message: '源单据未审核，不能下推（请先审核源单）' })
      }
      const next = buildPushNextRow(adapter, b)
      return json(res, 200, { ok: true, strFunc: sf, value: next, desc: '', message: '' })
    } catch (e) {
      return json(res, 200, { ok: false, message: String(e?.message || e) })
    }
  }

  routes[`${prefix}/item`] = async (req, res) => {
    const b = await readBody(req)
    const sf = String(b.strFunc || b.FItemType || '')
    if (!isItemStrFunc(sf)) return json(res, 200, { ok: false, message: `未知基础资料：${sf}` })
    return json(res, 200, adapter.listItem(sf, b.filterForm || null))
  }

  routes[`${prefix}/itemdo`] = async (req, res) => json(res, 200, adapter.itemOperate(await readBody(req)))

  routes[`${prefix}/report`] = async (req, res) => {
    const b = await readBody(req)
    // dtfilter = 前端 ReportView 契约键（{关键字: 值}，对齐企业版 /report）；filterForm 为旧兼容键。
    // 缺此兼容则报表「查询/应用筛选」的条件会被丢弃（前端只发 dtfilter）。同检具 v0.1.2 口径。
    return json(res, 200, runReport(adapter.db, String(b.strFunc || ''), b.dtfilter || b.filterForm || {}))
  }

  routes[`${prefix}/reportdetail`] = async (req, res) => {
    const b = await readBody(req)
    const focusRow = (Array.isArray(b.dtFoucuseRow) && b.dtFoucuseRow[0]) || b.row || {}
    return json(res, 200, runReportDetail(adapter.db, String(b.strFunc || ''), focusRow, b.strTab || 'usage'))
  }

  routes[`${prefix}/image`] = async (req, res) => {
    const b = await readBody(req)
    return json(res, 200, { ok: true, ...adapter.getImage({ id: b.id || b.FInterID, thumb: Boolean(b.thumb) }) })
  }

  routes[`${prefix}/popdata`] = async (_req, res) => json(res, 200, { ok: false, strFunc: '', value: { data: [] }, desc: '', message: '个人版未接入在线下拉数据源' })
  routes[`${prefix}/colset`] = async (req, res) => {
    // 契约镜像模具/设备个人版 /colset：op get/save + FPage 键 + {ok,value} 出参；
    // 共享客户端 colSet() 发 arrColSet、读 rsp.value（旧 data 形态致读写双失效）。
    const b = await readBody(req)
    const op = b.op === 'save' ? 'save' : 'get'
    const strFunc = typeof b.strFunc === 'string' ? b.strFunc.trim() : ''
    const FPage = typeof b.FPage === 'string' ? b.FPage.trim() : ''
    if (FPage === '') return json(res, 200, { ok: false, strFunc, op, message: '页面设置编码为空' })
    const k = `colset.${FPage}`
    if (op === 'get') {
      const raw = adapter.getSetting(k, '')
      return json(res, 200, { ok: true, strFunc, op: 'get', value: raw ? JSON.parse(raw) : [], message: '' })
    }
    const arr = Array.isArray(b.arrColSet) ? b.arrColSet : []
    adapter.setSetting(k, JSON.stringify(arr))
    return json(res, 200, { ok: true, strFunc, op: 'save', value: arr, message: '' })
  }
  routes[`${prefix}/filterset`] = async (req, res) => {
    // 契约镜像 colSet 同族：客户端 filterSetSave() 发 arrFilterSet、读 rsp.value。
    const b = await readBody(req)
    const strFunc = typeof b.strFunc === 'string' ? b.strFunc.trim() : ''
    const FPage = typeof b.FPage === 'string' ? b.FPage.trim() : ''
    if (FPage === '') return json(res, 200, { ok: false, strFunc, message: '页面设置编码为空' })
    const k = `filterset.${FPage}`
    const arr = Array.isArray(b.arrFilterSet) ? b.arrFilterSet : null
    if (arr) adapter.setSetting(k, JSON.stringify(arr))
    const raw = adapter.getSetting(k, '')
    return json(res, 200, { ok: true, strFunc, value: raw ? JSON.parse(raw) : [], message: '' })
  }

  routes[`${prefix}/ai-config`] = async (req, res) => {
    if (req.method === 'POST') return json(res, 200, saveAiConfig(adapter, await readBody(req)))
    return json(res, 200, getAiConfig(adapter))
  }
  routes[`${prefix}/ai-analyze`] = async (req, res) => {
    const b = await readBody(req)
    return json(res, 200, await analyzeWithAi(adapter, b))
  }
  routes[`${prefix}/ai-memory`] = async (req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1')
    if (req.method === 'DELETE') {
      if (u.searchParams.get('all') === '1') return json(res, 200, clearMemories(adapter))
      return json(res, 200, deleteMemory(adapter, u.searchParams.get('id')))
    }
    if (req.method === 'POST') {
      const b = await readBody(req)
      if (b && b.action === 'delete') return json(res, 200, deleteMemory(adapter, b.id))
      if (b && b.action === 'clear') return json(res, 200, clearMemories(adapter))
      if (b && b.action === 'import') return json(res, 200, importMemoriesBulk(adapter, b))
      return json(res, 200, saveMemory(adapter, b))
    }
    return json(res, 200, listMemories(adapter))
  }
  routes[`${prefix}/ai-prefs`] = async (req, res) => {
    if (req.method === 'POST') {
      const b = await readBody(req)
      return json(res, 200, saveAiBehaviorSettings(adapter, b))
    }
    return json(res, 200, getAiBehaviorSettings(adapter))
  }
  routes[`${prefix}/ai-memory/import`] = async (req, res) => {
    const b = await readBody(req, 5 * 1024 * 1024)
    return json(res, 200, importMemoriesBulk(adapter, b))
  }
  routes[`${prefix}/ai-kb/from-chat`] = async (req, res) => {
    const b = await readBody(req, 5 * 1024 * 1024)
    return json(res, 200, await createKbFromChat(adapter, b))
  }
  routes[`${prefix}/ai-kb`] = async (req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1')
    if (req.method === 'DELETE') {
      return json(res, 200, deleteKbDoc(adapter, u.searchParams.get('id')))
    }
    if (req.method === 'POST') {
      const b = await readBody(req, 20 * 1024 * 1024)
      if (b && b.action === 'toggle') return json(res, 200, toggleKbDoc(adapter, b.id, b.enabled))
      if (b && b.action === 'delete') return json(res, 200, deleteKbDoc(adapter, b.id))
      return json(res, 200, createKbDoc(adapter, b))
    }
    return json(res, 200, listKbDocs(adapter))
  }
  routes[`${prefix}/ai-kb/chunks`] = async (req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1')
    return json(res, 200, getKbDocChunks(adapter, u.searchParams.get('id')))
  }
  routes[`${prefix}/ai-kb/search`] = async (req, res) => {
    const b = await readBody(req)
    return json(res, 200, { ok: true, items: searchKbChunks(adapter, b.query || b.q || '', Number(b.topK) || 5) })
  }
  routes[`${prefix}/ai-skill`] = async (req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1')
    if (req.method === 'DELETE') {
      return json(res, 200, deleteSkill(adapter, u.searchParams.get('id')))
    }
    if (req.method === 'POST') {
      const b = await readBody(req)
      if (b && b.action === 'delete') return json(res, 200, deleteSkill(adapter, b.id))
      return json(res, 200, saveSkill(adapter, b))
    }
    return json(res, 200, listSkills(adapter))
  }

  const logoPath = join(adapter.dataDir, 'custom-logo.bin')
  routes[`${prefix}/logo`] = async (req, res) => {
    if (req.method === 'DELETE') { try { unlinkSync(logoPath) } catch {} return json(res, 200, { ok: true }) }
    if (req.method === 'POST') {
      const b = await readBody(req)
      const dataUrl = String(b.dataUrl || '')
      const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/)
      if (!m) return json(res, 200, { ok: false, message: '无效的图片格式' })
      const buf = Buffer.from(m[2], 'base64')
      if (buf.length > 256 * 1024) return json(res, 200, { ok: false, message: 'Logo 不能超过 256KB' })
      writeFileSync(logoPath, buf)
      return json(res, 200, { ok: true })
    }
    if (!existsSync(logoPath)) { res.writeHead(404); res.end(); return }
    const buf = readFileSync(logoPath)
    res.writeHead(200, { 'content-type': mimeOf(buf) || 'image/png', 'cache-control': 'no-store' })
    res.end(buf)
  }

  // 推广位本地路由 v3（与模具/设备个人版同构：零外部请求，素材只认包内 creatives.json 白名单，kill switch 见 globalEnabled）
  // moduleKey=clamp：模块隔离——模具的码只能激活模具，工装夹具的码只能激活工装夹具（v3 payload 末段校验）
  // device-info 由 promo.js 统一注册（含设备码/主机名/局域网IP/版本），此处不再自定义简化版以免覆盖 v3 信息卡
  // lanIp 简易现扫（仅信息卡回传卖家参考用，非二维码绑定路径）：按 192.168>172>10 降权 VPN 段，60s 缓存
  registerPromoRoutes(routes, adapter, prefix, { moduleKey: 'clamp', version: String(PKG.version || ''), hostLanIp: (() => {
    let cache = { at: 0, ip: '' }
    return () => {
      const now = Date.now()
      if (now - cache.at < 60000) return cache.ip
      const rank = (ip) => ip.startsWith('192.168.') ? 0 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 1 : ip.startsWith('10.') ? 2 : 3
      const ok = (ip) => !!ip && ip !== '0.0.0.0' && !ip.startsWith('127.') && !ip.startsWith('169.254.')
      const pool = []
      try {
        const ifaces = os.networkInterfaces()
        for (const k of Object.keys(ifaces)) for (const a of ifaces[k] || []) if ((a.family === 'IPv4' || a.family === 4) && !a.internal && ok(a.address)) pool.push(a.address)
      } catch { /* ignore */ }
      pool.sort((a, b) => rank(a) - rank(b))
      if (pool[0]) cache = { at: now, ip: pool[0] }
      return cache.ip
    }
  })() })

  return routes
}

export function apply(ctx, config = {}) {
  const prefix = `${String(config.routePrefix || '/m10-clamp-personal').replace(/\/$/, '')}/api`
  // dataDir 优先级：patch config.dataDir > 环境变量 M10_CLAMP_PERSONAL_DATA_DIR > 默认 ~/.m10-clamp-personal
  // 示例工装夹具默认关：仅当 patch config.sampleClamps: true 且工装夹具台账为空时插入一台（CLP-SAMPLE-001，可删除）
  const adapter = new PersonalClampAdapter({ dataDir: config.dataDir, seed: { dicts: true, sampleClamps: Boolean(config.sampleClamps) } })
  const operator = makeOperator(ctx)
  registerPersonalTools(ctx, adapter)
  const routes = createRoutes(adapter, prefix, operator)
  // webServer 为可选注入依赖：必须走 ctx.inject(['webServer'], scope => ...) 动态声明，
  // 否则 cordis 以「cannot get property "webServer" without inject」拒绝挂载路由（本包入口不激活）；
  // 注册统一用 scope.webServer.register（宿主接口），包 scope.effect 供卸载时随 scope 释放。
  ctx.inject(['webServer'], (scope) => {
    for (const [path, handler] of Object.entries(routes)) {
      scope.effect(() =>
        scope.webServer.register({
          kind: 'exact',
          path,
          handler: (req, res) => {
            try {
              const r = handler(req, res)
              if (r && typeof r.catch === 'function') {
                r.catch((e) => {
                  if (res.writableEnded) return
                  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
                  res.end(JSON.stringify({ ok: false, message: String((e && e.message) || e) }))
                })
              }
            } catch (e) {
              if (res.writableEnded) return
              res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
              res.end(JSON.stringify({ ok: false, message: String((e && e.message) || e) }))
            }
          },
        }),
      )
    }
  })
}
