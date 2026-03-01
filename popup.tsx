import { useState, useEffect } from "react"
import type { CampaignData, StoredData } from "./types"
import "./style.css"

function IndexPopup() {
  const [campaigns, setCampaigns] = useState<CampaignData[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [editMode, setEditMode] = useState(false)
  const [tabId, setTabId] = useState<number | null>(null)
  const [storageInfo, setStorageInfo] = useState<{ timestamp: number; count: number } | null>(null)

  // 获取当前活动标签页
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        setTabId(tabs[0].id)
      }
    })
  }, [])

  // 自动获取数据
  useEffect(() => {
    if (tabId) {
      const autoFetchData = async () => {
        setLoading(true)
        setError("")

        try {
          console.log("📤 自动发送消息到 content script...")
          const response = await chrome.tabs.sendMessage(tabId, { action: "getData" })
          console.log("📥 收到响应:", response)

          if (response?.success && response.data) {
            console.log("✅ 数据获取成功，数量:", response.data.length)
            setCampaigns(response.data)
          } else {
            console.error("❌ 响应格式错误:", response)
            setError("获取数据失败：响应格式不正确")
          }
        } catch (err) {
          console.error("❌ 发送消息失败:", err)
          setError("请确保在 Facebook Ads Manager 页面上使用此插件")
        } finally {
          setLoading(false)
        }
      }

      autoFetchData()
      loadStorageInfo()
    }
  }, [tabId])

  // 加载 storage 信息
  const loadStorageInfo = async () => {
    if (!tabId) return

    try {
      const result = await chrome.tabs.sendMessage(tabId, { action: "getStorage" })

      if (result?.success && result?.data) {
        setStorageInfo({
          timestamp: result.data.timestamp,
          count: result.data.campaigns.length
        })
      } else {
        setStorageInfo(null)
      }
    } catch (err) {
      console.error("加载 storage 信息失败:", err)
      setStorageInfo(null)
    }
  }

  // 从页面获取数据
  const fetchTableData = async () => {
    if (!tabId) {
      setError("无法获取当前标签页")
      return
    }

    setLoading(true)
    setError("")

    try {
      console.log("📤 发送消息到 content script...")
      const response = await chrome.tabs.sendMessage(tabId, { action: "getData" })
      console.log("📥 收到响应:", response)

      if (response?.success && response.data) {
        console.log("✅ 数据获取成功，数量:", response.data.length)
        setCampaigns(response.data)
        setEditMode(false)
      } else {
        console.error("❌ 响应格式错误:", response)
        setError("获取数据失败：响应格式不正确")
      }
    } catch (err) {
      console.error("❌ 发送消息失败:", err)
      setError("请确保在 Facebook Ads Manager 页面上使用此插件")
    } finally {
      setLoading(false)
    }
  }

  // 替换页面数据
  const replaceTableData = async () => {
    if (!tabId) {
      setError("无法获取当前标签页")
      return
    }

    setLoading(true)
    setError("")

    try {
      const response = await chrome.tabs.sendMessage(tabId, {
        action: "replaceData",
        data: campaigns
      })
      if (response?.success) {
        alert("✅ 表格数据已成功替换！")
        // Refresh storage info
        await loadStorageInfo()
      } else {
        setError("替换数据失败")
      }
    } catch (err) {
      setError("替换数据时出错")
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // 清除保存的数据
  const clearStoredData = async () => {
    if (!tabId) {
      setError("无法获取当前标签页")
      return
    }

    if (!confirm('确定要清除所有保存的修改数据吗？')) {
      return
    }

    try {
      await chrome.tabs.sendMessage(tabId, { action: "clearStorage" })
      alert('✅ 已清除所有保存的数据')
      await loadStorageInfo()
    } catch (err) {
      setError("清除数据时出错")
      console.error(err)
    }
  }

  // 导出保存的数据
  const exportStoredData = async () => {
    if (!tabId) {
      setError("无法获取当前标签页")
      return
    }

    try {
      const result = await chrome.tabs.sendMessage(tabId, { action: "getStorage" })

      if (result?.success && result?.data) {
        const dataStr = JSON.stringify(result.data, null, 2)
        const blob = new Blob([dataStr], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `fb-ads-${new Date().toISOString().slice(0, 10)}.json`
        a.click()
        URL.revokeObjectURL(url)
      } else {
        alert('❌ 没有找到保存的数据')
      }
    } catch (err) {
      setError("导出数据时出错")
      console.error(err)
    }
  }

  // 更新广告系列数据（编辑时使用，不同步）
  const updateCampaign = (id: string, field: keyof CampaignData, value: string) => {
    setCampaigns((prev) =>
      prev.map((campaign) =>
        campaign.id === id ? { ...campaign, [field]: value } : campaign
      )
    )
  }

  return (
    <div className="popup-container">
      <div className="popup-header">
        <h2>Facebook Ads Manager</h2>
        <p>表格数据管理工具</p>
      </div>

      <div className="popup-actions">
        <button
          onClick={fetchTableData}
          disabled={loading}
          className="btn btn-primary">
          {loading ? "加载中..." : "📥 获取页面数据"}
        </button>
        <button
          onClick={replaceTableData}
          disabled={loading || campaigns.length === 0}
          className="btn btn-success">
          {loading ? "处理中..." : "🔄 替换页面数据"}
        </button>
      </div>

      {error && <div className="error-message">⚠️ {error}</div>}

      {campaigns.length > 0 && (
        <div className="campaign-list">
          <div className="list-header">
            <h3>广告系列数据 ({campaigns.length})</h3>
            <div className="header-actions">
              <button
                onClick={() => setEditMode(!editMode)}
                className="btn btn-secondary">
                {editMode ? "✓ 完成编辑" : "✏️ 编辑模式"}
              </button>
            </div>
          </div>

          <div className="campaign-table">
            <div className="table-header">
              <div>广告系列</div>
              <div>投放</div>
              <div>操作</div>
              <div>成效</div>
              <div>单次成效费用</div>
              <div>预算</div>
              <div>已花费金额</div>
              <div>展示次数</div>
              <div>完成注册次数</div>
              <div>单次完成注册费用</div>
              <div>点击量（全部）</div>
            </div>

            {campaigns.map((campaign) => (
              <div key={campaign.id} className="table-row">
                {/* 1. 广告系列 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.name}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "name", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.name}</div>
                  )}
                </div>
                {/* 2. 投放 */}
                <div>
                  {editMode ? (
                    <select
                      value={campaign.status}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "status", e.target.value)
                      }>
                      <option value="活跃">活跃</option>
                      <option value="已关闭">已关闭</option>
                      <option value="未投放">未投放</option>
                      <option value="暂停">暂停</option>
                      <option value="已完成">已完成</option>
                    </select>
                  ) : (
                    <span
                      className={`status-badge ${
                        campaign.status === "活跃" ? "active" : ""
                      }`}>
                      {campaign.status}
                    </span>
                  )}
                </div>
                {/* 3. 操作 - 显示"—" */}
                <div className="cell-content">—</div>
                {/* 4. 成效 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.results}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "results", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.results}</div>
                  )}
                </div>
                {/* 5. 单次成效费用 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.costPerResult}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "costPerResult", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.costPerResult}</div>
                  )}
                </div>
                {/* 6. 预算 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.budget}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "budget", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.budget}</div>
                  )}
                </div>
                {/* 7. 已花费金额 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.spend}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "spend", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.spend}</div>
                  )}
                </div>
                {/* 8. 展示次数 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.impressions}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "impressions", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.impressions}</div>
                  )}
                </div>
                {/* 9. 完成注册次数 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.registrations}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "registrations", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.registrations}</div>
                  )}
                </div>
                {/* 10. 单次完成注册费用 */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.costPerRegistration}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "costPerRegistration", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.costPerRegistration}</div>
                  )}
                </div>
                {/* 11. 点击量（全部） */}
                <div>
                  {editMode ? (
                    <input
                      type="text"
                      value={campaign.clicks}
                      onChange={(e) =>
                        updateCampaign(campaign.id, "clicks", e.target.value)
                      }
                    />
                  ) : (
                    <div className="cell-content">{campaign.clicks}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {storageInfo && (
        <div className="data-management">
          <div className="storage-info">
            <span className="storage-timestamp">
              已保存: {new Date(storageInfo.timestamp).toLocaleString('zh-CN')}
              ({storageInfo.count} 条数据)
            </span>
          </div>

          <div className="storage-buttons">
            <button
              onClick={clearStoredData}
              className="btn btn-danger"
              title="清除所有保存的数据">
              🗑️ 清除保存
            </button>

            <button
              onClick={exportStoredData}
              className="btn btn-secondary"
              title="导出保存的数据为 JSON">
              📤 导出数据
            </button>
          </div>
        </div>
      )}

      {campaigns.length === 0 && !loading && (
        <div className="empty-state">
          <p>点击"获取页面数据"开始使用</p>
        </div>
      )}
    </div>
  )
}

export default IndexPopup
