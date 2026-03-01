import type { PlasmoCSConfig } from "plasmo"

export const config: PlasmoCSConfig = {
  matches: ["https://adsmanager.facebook.com/*"],
  all_frames: true
}

// 广告系列数据类型
interface CampaignData {
  id: string
  name: string
  status: string
  budget: string
  results: string
  reach: string
  impressions: string
  costPerResult: string
  spend: string
  registrations: string
  costPerRegistration: string
  clicks: string
}

// 等待表格加载完成
function waitForTable(timeout = 15000): Promise<boolean> {
  return new Promise((resolve) => {
    const startTime = Date.now()

    const checkTable = () => {
      const elapsed = Date.now() - startTime

      // 方法1: 检查 role="row" 的行
      const tableRows = document.querySelectorAll('div[role="row"]')
      console.log(`[${elapsed}ms] 检查表格: 找到 ${tableRows.length} 行`)

      // 方法2: 检查 Facebook 特定的数据单元格
      const dataCells = document.querySelectorAll('div._4lg0, div._4lg5, div._4lg6')
      console.log(`[${elapsed}ms] 检查数据单元格: 找到 ${dataCells.length} 个`)

      // 方法3: 检查是否有广告内容（包含"campaign"或数字的链接）
      const campaignLinks = document.querySelectorAll('a[href*="campaign"], a[href*="adset"]')
      console.log(`[${elapsed}ms] 检查广告链接: 找到 ${campaignLinks.length} 个`)

      // 判断条件：只要有足够的数据单元格就认为表格已加载
      if (dataCells.length >= 20) {
        console.log(`✓ 表格已加载！`)
        console.log(`  - ${tableRows.length} 行（可能不完全）`)
        console.log(`  - ${dataCells.length} 个数据单元格`)
        console.log(`  - ${campaignLinks.length} 个广告链接`)
        resolve(true)
        return
      }

      // 超时检查 - 如果有超过 10 个数据单元格，也认为是成功
      if (elapsed > timeout) {
        if (dataCells.length >= 10) {
          console.log(`✓ 表格数据已加载（超时但有数据）`)
          console.log(`  - ${tableRows.length} 行`)
          console.log(`  - ${dataCells.length} 个数据单元格`)
          resolve(true)
        } else {
          console.warn("⚠️ 等待表格超时")
          console.log(`最终状态:`)
          console.log(`  - ${tableRows.length} 行`)
          console.log(`  - ${dataCells.length} 个数据单元格`)
          console.log(`  - ${campaignLinks.length} 个广告链接`)
          console.log(`\n💡 提示: 尝试滚动页面或运行 fbTestSelectors() 测试选择器`)
          resolve(false)
        }
        return
      }

      // 继续检查
      setTimeout(checkTable, 500)
    }

    // 延迟 2 秒后开始检查，给页面更多加载时间
    setTimeout(checkTable, 2000)
  })
}

// 获取页面表格数据
function getTableData(): CampaignData[] {
  const campaigns: CampaignData[] = []

  console.log("🔍 开始查找表格数据...")
  console.log("📄 当前页面 URL:", window.location.href)
  console.log("📄 页面标题:", document.title)

  console.log("\n=== 精准策略：查找 _1gda 数据行容器 ===")

  // Facebook Ads Manager 的数据行容器
  // 每个数据行都在一个 <div class="_1gda _2djg"> 中
  const rowDivs = document.querySelectorAll('div._1gda._2djg')
  console.log(`找到 ${rowDivs.length} 个数据行容器`)

  if (rowDivs.length === 0) {
    console.log("⚠️ 未找到数据行")
    return []
  }

  rowDivs.forEach((rowDiv, index) => {
    console.log(`\n处理行 ${index}`)

    // 在这个 div 内部查找所有数据单元格的 span 包装器
    const cellSpans = rowDiv.querySelectorAll('span[data-surface*="/table_cell:"]')
    console.log(`  找到 ${cellSpans.length} 个单元格`)

    const campaign: Partial<CampaignData> = {
      id: `campaign_${index}`
    }

    // 先检查是否是总结行（通过名称判断）
    let isSummaryRow = false

    // 方法1: 通过名称检测
    cellSpans.forEach((cellSpan) => {
      const cellSurface = cellSpan.getAttribute('data-surface') || ''
      if (cellSurface.includes('forObjectType(name,') || cellSurface.includes('/table_cell:name')) {
        const nameLink = cellSpan.querySelector('span._3dfi')
        let nameText = nameLink?.textContent?.trim() || cellSpan.textContent?.trim() || ''

        // 清理工具栏文本
        nameText = nameText
          .replace(/图表编辑对比打开下拉菜单/g, '')
          .replace(/图表|编辑|对比|打开下拉菜单/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()

        console.log(`  名称字段: "${nameText}"`)

        // 检查是否是总结行 - 添加更多关键词
        const summaryKeywords = [
          '汇总', '总计', '总和', '全部', '所有', '所有广告',
          'Total', 'All', 'Summary', 'Aggregate',
          'All campaigns', 'All ad sets', 'All ads'
        ]

        if (summaryKeywords.some(keyword => nameText.includes(keyword))) {
          console.log(`  ⚠️ 跳过总结行（名称匹配）: "${nameText}"`)
          isSummaryRow = true
        }
      }
    })

    // 方法2: 如果是最后一行，也可能是总结行
    if (!isSummaryRow && index === rowDivs.length - 1) {
      console.log(`  ⚠️ 跳过最后一行（可能是总结行）`)
      isSummaryRow = true
    }

    // 如果是总结行，跳过处理
    if (isSummaryRow) {
      return
    }

    cellSpans.forEach((cellSpan) => {
      // 获取单元格内的 div 或直接获取文本
      const cellDiv = cellSpan.querySelector('div._4lg0, div._4lg5')
      let text = cellDiv?.textContent?.trim() || cellSpan.textContent?.trim()

      if (!text || text.length < 1) return

      // 清理常见的无用文本
      text = text.trim()

      // 跳过纯符号或空文本
      if (!text || text === '​' || text.length < 1) return

      const cellSurface = cellSpan.getAttribute('data-surface') || ''

      // 显示所有单元格信息用于调试
      const cellType = cellSurface.split('/table_cell:').pop() || cellSurface.split('/').pop() || 'unknown'
      console.log(`  [${cellType}]: "${text.substring(0, 30)}"`)


      // 使用 data-surface 属性来识别列类型
      if (cellSurface.includes('table_cell:row_selector') ||
          cellSurface.includes('forObjectType(toggle')) {
        return
      }

      if (cellSurface.includes('forObjectType(name,') || cellSurface.includes('/table_cell:name')) {
        if (!campaign.name) {
          // 从链接中提取名称
          const nameLink = cellSpan.querySelector('span._3dfi')
          if (nameLink) {
            campaign.name = nameLink.textContent?.trim() || text
          } else {
            // 清理工具栏文本
            let cleanName = text
              .replace(/图表编辑对比打开下拉菜单/g, '')
              .replace(/图表|编辑|对比|打开下拉菜单/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
            campaign.name = cleanName || text
          }
        }
        return
      }

      if (cellSurface.includes('forObjectType(delivery,')) {
        // 匹配所有可能的状态
        if (text === '活跃' || text === '未投放' || text === '投放中' || text === '暂停' ||
            text === '已完成' || text === '已关闭' || text === 'inactive' || text === 'active') {
          campaign.status = text
        }
        return
      }

      if (cellSurface.includes('recommendations_guidance')) {
        return
      }

      // 成效 - results
      if (cellSurface.includes('forAttributionWindow(results,') ||
          cellSurface.includes('/table_cell:results') ||
          cellSurface.includes('forAttributionWindowType(results,')) {
        // 提取纯数字部分
        const numberMatch = text.match(/^(\d[\d,\.]*)/)
        if (numberMatch) {
          campaign.results = numberMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.results = text
        }
        return
      }

      // 单次成效费用 - cost_per_result
      if (cellSurface.includes('cost_per_result') ||
          cellSurface.includes('forAttributionWindow(cost_per_result,') ||
          cellSurface.includes('/table_cell:cost_per_result') ||
          cellSurface.includes('forAttributionWindowType(cost_per_result,')) {
        // 提取金额部分
        const moneyMatch = text.match(/([¥$]\s*[\d,\.]+)/)
        if (moneyMatch) {
          campaign.costPerResult = moneyMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.costPerResult = text
        }
        return
      }

      // 预算 - budget
      if (cellSurface.includes('forObjectType(budget,') ||
          cellSurface.includes('/table_cell:budget') ||
          cellSurface.includes('forObjectType(lifetime_budget,')) {
        // 提取预算金额
        const moneyMatch = text.match(/([¥$]\s*[\d,\.]+)/)
        if (moneyMatch) {
          campaign.budget = moneyMatch[1]
        } else if (text.match(/^[\d,\.]+$/) && text !== '-' && text !== '—') {
          campaign.budget = '$' + text
        } else if (text === '-' || text === '—') {
          campaign.budget = text
        }
        return
      }

      // 已花费金额 - spend
      if (cellSurface.includes('/table_cell:spend') ||
          cellSurface.includes('forAttributionWindow(spend,') ||
          cellSurface.includes('forAttributionWindowType(spend,')) {
        // 提取已花费金额
        const moneyMatch = text.match(/([¥$]\s*[\d,\.]+)/)
        if (moneyMatch) {
          campaign.spend = moneyMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.spend = text
        }
        return
      }

      // 展示次数 - impressions
      if (cellSurface.includes('/table_cell:impressions') ||
          cellSurface.includes('forAttributionWindow(impressions,') ||
          cellSurface.includes('forAttributionWindowType(impressions,')) {
        // 提取数字部分
        const numberMatch = text.match(/^(\d[\d,\.]*)/)
        if (numberMatch) {
          campaign.impressions = numberMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.impressions = text
        }
        return
      }

      // 完成注册次数 - actions:omni_complete_registration
      if (cellSurface.includes('actions:omni_complete_registration') ||
          cellSurface.includes('actions:complete_registration') ||
          cellSurface.includes('actions:registration') ||
          cellSurface.includes('forAttributionWindow(actions,') ||
          cellSurface.includes('/table_cell:actions')) {
        const numberMatch = text.match(/^(\d[\d,\.]*)/)
        if (numberMatch) {
          campaign.registrations = numberMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.registrations = text
        }
        return
      }

      // 单次完成注册费用 - cost_per_action_type:omni_complete_registration
      if (cellSurface.includes('cost_per_action_type:omni_complete_registration') ||
          cellSurface.includes('cost_per_action_type:complete_registration') ||
          cellSurface.includes('cost_per_action_type:registration') ||
          cellSurface.includes('forAttributionWindow(cost_per_action_type,') ||
          cellSurface.includes('/table_cell:cost_per_action_type')) {
        const moneyMatch = text.match(/([¥$]\s*[\d,\.]+)/)
        if (moneyMatch) {
          campaign.costPerRegistration = moneyMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.costPerRegistration = text
        }
        return
      }

      // 点击量（全部）
      if (cellSurface.includes('/table_cell:clicks') ||
          cellSurface.includes('forAttributionWindow(clicks,') ||
          cellSurface.includes('forAttributionWindowType(clicks,')) {
        const numberMatch = text.match(/^(\d[\d,\.]*)/)
        if (numberMatch) {
          campaign.clicks = numberMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.clicks = text
        }
        return
      }

      // 覆盖人数 - reach
      if (cellSurface.includes('/table_cell:reach') ||
          cellSurface.includes('forAttributionWindow(reach,') ||
          cellSurface.includes('forAttributionWindowType(reach,')) {
        // 提取数字部分
        const numberMatch = text.match(/^(\d[\d,\.]*)/)
        if (numberMatch) {
          campaign.reach = numberMatch[1]
        } else if (text === '-' || text === '—') {
          campaign.reach = text
        }
        return
      }
    })

    // 如果没有找到名称，尝试查找链接
    if (!campaign.name) {
      const nameLink = rowDiv.querySelector('a span._3dfi, a span.ellipsis')
      if (nameLink) {
        campaign.name = nameLink.textContent?.trim() || `广告系列 ${index + 1}`
      }
    }

    // 设置默认值
    campaign.name = campaign.name || `广告系列 ${index + 1}`
    campaign.status = campaign.status || "未知"
    campaign.budget = campaign.budget || "未设置"
    campaign.results = campaign.results || "0"
    campaign.reach = campaign.reach || "0"
    campaign.impressions = campaign.impressions || "0"
    campaign.costPerResult = campaign.costPerResult || "未设置"
    campaign.spend = campaign.spend || "0"
    campaign.registrations = campaign.registrations || "0"
    campaign.costPerRegistration = campaign.costPerRegistration || "0"
    campaign.clicks = campaign.clicks || "0"

    campaigns.push(campaign as CampaignData)
    console.log(`✅ 提取完成: ${campaign.name} | ${campaign.status} | ${campaign.budget} | 成效:${campaign.results} | 注册:${campaign.registrations}`)
  })

  console.log(`\n=== 提取完成 ===`)
  console.log(`✓ 总共提取 ${campaigns.length} 条广告系列数据`)
  campaigns.forEach((c, i) => {
    console.log(`${i + 1}. ${c.name} - ${c.budget} - ${c.status}`)
  })

  return campaigns
}

// 替换表格数据
function replaceTableData(newData: CampaignData[]): void {
  console.log(`🔄 准备替换 ${newData.length} 条数据`)

  // 获取所有数据行容器
  const rowDivs = document.querySelectorAll('div._1gda._2djg')
  console.log(`  找到 ${rowDivs.length} 个数据行容器`)

  if (rowDivs.length === 0) {
    console.error(`❌ 没有找到数据行！请确认页面加载完成`)
    return
  }

  newData.forEach((campaign, index) => {
    if (index >= rowDivs.length) {
      console.warn(`⚠️ 行索引超出范围: ${index}`)
      return
    }

    const rowDiv = rowDivs[index]
    const cellSpans = rowDiv.querySelectorAll('span[data-surface*="table_cell:"]')

    console.log(`\n处理行 ${index} (${campaign.name}): 找到 ${cellSpans.length} 个单元格`)

    // 定义字段对应的 data-surface 模式（与 getTableData 保持一致）
    const surfacePatterns: Record<keyof CampaignData, string[]> = {
      name: ['forObjectType(name,', '/table_cell:name'],
      status: ['forObjectType(delivery,'],
      budget: ['forObjectType(budget,', '/table_cell:budget'],
      results: ['results,default)', 'forAttributionWindow(results,)', '/table_cell:results', 'forAttributionWindowType(results,'],
      costPerResult: ['cost_per_result', 'forAttributionWindow(cost_per_result,)', '/table_cell:cost_per_result', 'forAttributionWindowType(cost_per_result,'],
      spend: ['/table_cell:spend', 'forAttributionWindow(spend,'],
      impressions: ['forAttributionWindow(impressions,)', '/table_cell:impressions', 'forAttributionWindowType(impressions,'],
      reach: ['forAttributionWindow(reach,)', '/table_cell:reach', 'forAttributionWindowType(reach,'],
      registrations: ['actions:omni_complete_registration', 'actions:complete_registration', '/table_cell:actions'],
      costPerRegistration: ['cost_per_action_type:omni_complete_registration', 'cost_per_action_type:complete_registration'],
      clicks: ['forAttributionWindow(clicks,)', '/table_cell:clicks', 'forAttributionWindowType(clicks,'],
      id: []
    }

    // 遍历所有单元格并更新
    let matchCount = 0
    cellSpans.forEach((cellSpan, cellIndex) => {
      const cellSurface = cellSpan.getAttribute('data-surface') || ''

      // 跳过表头单元格
      if (cellSurface.includes('table_column_header')) {
        console.log(`  📍 [${cellIndex}] 跳过表头单元格`)
        return
      }

      // 跳过非数据单元格
      if (cellSurface.includes('row_selector') ||
          cellSurface.includes('toggle,CAMPAIGN_GROUP') ||
          cellSurface.includes('recommendations_guidance') ||
          cellSurface.includes('suggestions_toggle')) {
        console.log(`  📍 [${cellIndex}] 跳过非数据单元格: ${cellSurface.substring(0, 60)}`)
        return
      }

      // 显示所有单元格的 data-surface 用于调试
      const surfaceShort = cellSurface.split('/').pop() || cellSurface.substring(0, 100)
      console.log(`  📍 [${cellIndex}] 单元格: ${surfaceShort}`)

      // 检查每个字段
      let fieldMatched = false
      let matchedFields: string[] = []
      Object.entries(surfacePatterns).forEach(([field, patterns]) => {
        if (patterns.length === 0) return

        const isMatch = patterns.some(pattern => cellSurface.includes(pattern))
        if (isMatch) {
          fieldMatched = true
          matchedFields.push(field)
          matchCount++
          const newValue = campaign[field as keyof CampaignData]

          // 只跳过空值和"未设置"，允许"0"
          if (!newValue || newValue === '未设置') {
            console.log(`      ⚠️ ${field}: 跳过 (值为 "${newValue}")`)
            return
          }

          console.log(`      ✅ ${field}: 匹配！新值 = "${newValue}"`)

          // 根据字段类型更新内容
          if (field === 'name') {
            // 名称字段：找到 span._3dfi 或 a 链接
            // 使用 cellSpan 内部的递归查找
            let nameLink = cellSpan.querySelector('span._3dfi, a.xt0psk2')

            // 如果找不到，尝试在整个 cellSpan 内部查找
            if (!nameLink) {
              nameLink = Array.from(cellSpan.getElementsByTagName('span')).find(el =>
                el.classList.contains('_3dfi') || el.classList.contains('_3dfj')
              )
              if (!nameLink) {
                nameLink = cellSpan.querySelector('a')
              }
            }

            if (nameLink) {
              const oldText = nameLink.textContent?.trim()
              if (oldText !== newValue) {
                console.log(`      📝 更新 name: "${oldText}" -> "${newValue}"`)
                nameLink.textContent = newValue
                console.log(`      ✅ 已更新 name: ${newValue}`)
              } else {
                console.log(`      ⊙ name 文本相同，跳过`)
              }
            } else {
              console.log(`      ⚠️ 未找到 name 元素`)
            }
          } else if (field === 'status') {
            // 状态字段：找到 span.x1vvvo52
            let statusSpan = cellSpan.querySelector('span.x1vvvo52')

            if (!statusSpan) {
              statusSpan = Array.from(cellSpan.getElementsByTagName('span')).find(el =>
                el.classList.contains('x1vvvo52')
              )
            }

            if (statusSpan) {
              const oldText = statusSpan.textContent?.trim()
              if (oldText !== newValue) {
                console.log(`      📝 更新 status: "${oldText}" -> "${newValue}"`)
                statusSpan.textContent = newValue
                console.log(`      ✅ 已更新 status: ${newValue}`)
              } else {
                console.log(`      ⊙ status 文本相同，跳过`)
              }
            } else {
              console.log(`      ⚠️ 未找到 status 元素`)
            }
          } else if (field === 'results') {
            // 成效字段特殊处理：需要找到包含数字的 div._7el8
            let resultsDiv = cellSpan.querySelector('div._7el8')

            if (!resultsDiv) {
              // 备用1：通过属性查找
              resultsDiv = cellSpan.querySelector('div[geotextcolor="value"]')
            }

            if (!resultsDiv) {
              // 备用2：通过 getElementsByTagName 查找
              const allDivs = cellSpan.getElementsByTagName('div')
              for (const div of allDivs) {
                if (div.classList.contains('_7el8')) {
                  resultsDiv = div
                  break
                }
              }
            }

            if (resultsDiv) {
              const oldText = resultsDiv.textContent?.trim()
              if (oldText !== newValue) {
                console.log(`      📝 更新 results: "${oldText}" -> "${newValue}"`)
                resultsDiv.textContent = newValue
                console.log(`      ✅ 已更新 results: ${newValue}`)

                // 触发事件让 React 知道数据变了
                const events = ['input', 'change', 'blur']
                events.forEach(eventType => {
                  const event = new Event(eventType, { bubbles: true })
                  resultsDiv.dispatchEvent(event)
                })

                // 尝试触发父元素的事件
                const parent = resultsDiv.parentElement
                if (parent) {
                  events.forEach(eventType => {
                    const event = new Event(eventType, { bubbles: true })
                    parent.dispatchEvent(event)
                  })
                }
              } else {
                console.log(`      ⊙ results 文本相同，跳过`)
              }
            } else {
              console.log(`      ⚠️ 未找到 results div._7el8 元素`)
              // 调试：打印 cellSpan 的 innerHTML 的前 500 个字符
              console.log(`      🔍 cellSpan HTML: ${cellSpan.innerHTML.substring(0, 500)}`)
            }
          } else {
            // 其他字段：找到文本容器
            // 尝试多种选择器 - 从 cellSpan 内部查找
            let cellDiv = cellSpan.querySelector('div._4lg0, div._4lg5, div._1b33, div.ellipsis')

            // 如果没找到，尝试查找 cellSpan 父级的 div
            if (!cellDiv) {
              const parentDiv = cellSpan.parentElement
              if (parentDiv && (parentDiv.classList.contains('_4lg0') || parentDiv.classList.contains('_4lg5'))) {
                cellDiv = parentDiv
              }
            }

            if (cellDiv) {
              // 获取当前显示的文本
              const currentText = cellDiv.textContent?.trim() || ''

              // 只在值真正改变时更新
              if (currentText && currentText !== newValue) {
                console.log(`      📝 更新文本: "${currentText}" -> "${newValue}"`)

                // 策略: 遍历所有子节点，找到包含数字/金额的文本节点并更新
                let updated = false
                const allChildNodes = []

                // 递归收集所有文本节点
                function collectTextNodes(element) {
                  element.childNodes.forEach(node => {
                    if (node.nodeType === Node.TEXT_NODE) {
                      const text = node.textContent?.trim()
                      if (text) {
                        allChildNodes.push(node)
                      }
                    } else if (node.nodeType === Node.ELEMENT_NODE) {
                      collectTextNodes(node)
                    }
                  })
                }

                collectTextNodes(cellDiv)

                // 尝试匹配并更新每个文本节点
                for (const textNode of allChildNodes) {
                  const nodeText = textNode.textContent?.trim() || ''

                  // 检查是否包含新值的一部分（用于处理"单日"等后缀分开的情况）
                  if (nodeText.includes(newValue) || nodeText.startsWith('$') || nodeText.startsWith('¥') || /^\d[\d,\.]*$/.test(nodeText)) {
                    textNode.textContent = newValue
                    updated = true
                    console.log(`      ✅ 已更新文本节点: "${nodeText}" -> "${newValue}"`)
                    break
                  }
                }

                if (updated) {
                  // 触发事件通知 React
                  const events = ['input', 'change', 'blur', 'keyup']
                  events.forEach(eventType => {
                    const event = new Event(eventType, { bubbles: true })
                    cellDiv.dispatchEvent(event)
                  })
                } else {
                  console.log(`      ⚠️ 无法找到匹配的文本节点`)
                }
              } else {
                console.log(`      ⊙ 文本相同，跳过: "${currentText}"`)
              }
            } else {
              console.log(`      ⚠️ 未找到文本容器 div`)
            }
          }
        }
      })

      // 显示此单元格匹配的所有字段
      if (matchedFields.length > 0) {
        console.log(`      📋 此单元格匹配的字段: ${matchedFields.join(', ')}`)
      }
    })

    if (matchCount === 0) {
      console.warn(`  ⚠️ 行 ${index} 没有匹配到任何字段！`)
    } else {
      console.log(`  ✓ 行 ${index} 共匹配 ${matchCount} 个字段`)
    }
  })

  console.log("✅ 替换完成")

  // 尝试触发 React 重新渲染
  setTimeout(() => {
    // 方法1: 触发 window resize
    window.dispatchEvent(new Event('resize'))

    // 方法2: 触发表格容器的 scroll
    const tableContainer = document.querySelector('div._3h1i._1mie')
    if (tableContainer) {
      tableContainer.dispatchEvent(new Event('scroll', { bubbles: true }))
    }

    // 方法3: 找到并更新所有 data-reactroot
    const reactRoots = document.querySelectorAll('[data-reactroot], [data-react-checksum]')
    reactRoots.forEach(root => {
      const event = new Event('input', { bubbles: true })
      root.dispatchEvent(event)
    })

    console.log("🔄 已触发刷新事件")
  }, 100)
}

// 更新单个单元格
function updateTableCell(campaignId: string, field: keyof CampaignData, value: string): void {
  console.log(`🔄 更新单元格: campaignId=${campaignId}, field=${field}, value=${value}`)

  // 从 campaignId 中提取索引（格式：campaign_0, campaign_1 等）
  const index = parseInt(campaignId.split('_').pop() || '0')

  // 获取所有数据行容器
  const rowDivs = document.querySelectorAll('div._1gda._2djg')

  if (index >= rowDivs.length) {
    console.warn(`⚠️ 行索引超出范围: ${index}`)
    return
  }

  const rowDiv = rowDivs[index]
  const cellSpans = rowDiv.querySelectorAll('span[data-surface*="/table_cell:"]')

  console.log(`  找到 ${cellSpans.length} 个单元格`)

  // 根据 field 找到对应的 data-surface 模式
  const surfacePatterns: Record<keyof CampaignData, string[]> = {
    name: ['forObjectType(name,', '/table_cell:name'],
    status: ['forObjectType(delivery,'],
    budget: ['forObjectType(budget,', '/table_cell:budget'],
    results: ['forAttributionWindow(results,)', '/table_cell:results', 'forAttributionWindowType(results,'],
    costPerResult: ['forAttributionWindow(cost_per_result,)', '/table_cell:cost_per_result', 'forAttributionWindowType(cost_per_result,'],
    spend: ['/table_cell:spend', 'forAttributionWindow(spend,'],
    impressions: ['forAttributionWindow(impressions,)', '/table_cell:impressions', 'forAttributionWindowType(impressions,'],
    reach: ['forAttributionWindow(reach,)', '/table_cell:reach', 'forAttributionWindowType(reach,'],
    registrations: ['actions:omni_complete_registration', 'actions:complete_registration', '/table_cell:actions'],
    costPerRegistration: ['cost_per_action_type:omni_complete_registration', 'cost_per_action_type:complete_registration'],
    clicks: ['forAttributionWindow(clicks,)', '/table_cell:clicks', 'forAttributionWindowType(clicks,'],
    id: []
  }

  const patterns = surfacePatterns[field] || []

  cellSpans.forEach((cellSpan) => {
    const cellSurface = cellSpan.getAttribute('data-surface') || ''

    // 检查是否匹配目标字段
    const isMatch = patterns.some(pattern => cellSurface.includes(pattern))

    if (isMatch) {
      // 找到文本节点并更新
      const cellDiv = cellSpan.querySelector('div._4lg0, div._4lg5')
      const nameLink = cellSpan.querySelector('span._3dfi')

      if (nameLink && field === 'name') {
        // 名称字段特殊处理
        nameLink.textContent = value
        console.log(`  ✅ 更新名称: ${value}`)
      } else if (cellDiv) {
        cellDiv.textContent = value
        console.log(`  ✅ 更新 ${field}: ${value}`)
      } else {
        cellSpan.textContent = value
        console.log(`  ✅ 更新 ${field}: ${value}`)
      }
    }
  })
}

// 监听来自 popup 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getData") {
    // 先等待表格加载，再获取数据
    waitForTable().then((loaded) => {
      if (loaded) {
        const data = getTableData()
        sendResponse({ success: true, data })
      } else {
        sendResponse({ success: false, error: "表格加载超时" })
      }
    })
    return true // 保持消息通道开放
  } else if (request.action === "updateCell") {
    updateTableCell(request.campaignId, request.field, request.value)
    sendResponse({ success: true })
  } else if (request.action === "replaceData") {
    replaceTableData(request.data)
    // Save to storage for auto-apply on next page load
    saveToStorage(request.data).catch(err => console.error('保存失败:', err))
    sendResponse({ success: true })
  } else if (request.action === "clearStorage") {
    clearStorage().then(() => sendResponse({ success: true }))
    return true
  } else if (request.action === "getStorage") {
    loadFromStorage().then(data => sendResponse({ success: true, data }))
    return true
  }
  return true
})

// ========== Storage Functions ==========

// Storage key constant
const STORAGE_KEY = 'fb_ads_modified_data'

// 存储数据类型定义
interface StoredData {
  version: string
  timestamp: number
  url: string
  campaigns: CampaignData[]
}

// 保存修改后的数据到 storage
async function saveToStorage(data: CampaignData[]): Promise<void> {
  try {
    const url = window.location.href
    const storedData: StoredData = {
      version: '1.0',
      timestamp: Date.now(),
      url,
      campaigns: data
    }
    await chrome.storage.local.set({ [STORAGE_KEY]: storedData })
    console.log('💾 数据已保存到 storage:', storedData.campaigns.length, '条记录')
  } catch (error) {
    console.error('❌ 保存到 storage 失败:', error)
  }
}

// 从 storage 加载数据
async function loadFromStorage(): Promise<StoredData | null> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY)
    const storedData = result[STORAGE_KEY] as StoredData | undefined

    if (!storedData) {
      console.log('📭 Storage 中没有保存的数据')
      return null
    }

    // 检查 URL 是否匹配（同一个 Facebook 页面）
    if (storedData.url !== window.location.href) {
      console.log('⚠️ Storage 数据来自不同页面，忽略')
      return null
    }

    // 检查数据是否太旧（可选：7天）
    const maxAge = 7 * 24 * 60 * 60 * 1000  // 7 天（毫秒）
    if (Date.now() - storedData.timestamp > maxAge) {
      console.log('⚠️ Storage 数据已过期，清除')
      await clearStorage()
      return null
    }

    console.log('📥 从 storage 加载数据:', storedData.campaigns.length, '条记录')
    return storedData
  } catch (error) {
    console.error('❌ 从 storage 加载失败:', error)
    return null
  }
}

// 清除 storage
async function clearStorage(): Promise<void> {
  try {
    await chrome.storage.local.remove(STORAGE_KEY)
    console.log('🗑️ Storage 已清除')
  } catch (error) {
    console.error('❌ 清除 storage 失败:', error)
  }
}

// 在页面加载时自动应用保存的数据
async function autoApplyStoredData(): Promise<void> {
  console.log('🔄 检查是否有保存的数据需要自动应用...')

  const storedData = await loadFromStorage()
  if (!storedData || storedData.campaigns.length === 0) {
    return
  }

  // 等待表格加载
  const tableLoaded = await waitForTable()
  if (!tableLoaded) {
    console.log('⚠️ 表格加载超时，无法自动应用数据')
    return
  }

  // 应用保存的数据
  console.log('✨ 开始自动应用保存的数据...')
  replaceTableData(storedData.campaigns)

  // 显示通知给用户
  showNotification(`✅ 已自动应用 ${storedData.campaigns.length} 条修改的数据`)
}

// 显示页面内通知
function showNotification(message: string): void {
  const notification = document.createElement('div')
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #1877f2;
    color: white;
    padding: 12px 20px;
    border-radius: 8px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    font-weight: 500;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 2147483647;
    animation: slideIn 0.3s ease-out;
  `

  // 添加动画关键帧
  const style = document.createElement('style')
  style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateX(400px);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }
    @keyframes fadeOut {
      from {
        opacity: 1;
      }
      to {
        opacity: 0;
      }
    }
  `
  document.head.appendChild(style)

  notification.textContent = message
  document.body.appendChild(notification)

  // 5秒后自动移除
  setTimeout(() => {
    notification.style.animation = 'fadeOut 0.3s ease-out'
    setTimeout(() => {
      notification.remove()
    }, 300)
  }, 5000)
}

console.log("Facebook Ads Manager 表格数据插件已加载")

// ==================== 调试函数定义 ====================

// 调试函数 - 查看表格结构
function debugFBTable() {
  console.log("=== Facebook 表格调试信息 ===")

  // 查找所有可能的表格容器
  const tables = document.querySelectorAll('[role="table"], [role="grid"], table')
  console.log(`找到 ${tables.length} 个表格容器`)

  tables.forEach((table, i) => {
    console.log(`\n表格 ${i + 1}:`)
    console.log("- HTML:", table.innerHTML.substring(0, 200))
    console.log("- Classes:", table.className)
    console.log("- Attributes:", Array.from(table.attributes).map((a) => `${a.name}="${a.value}"`).join(", "))
  })

  // 查找所有行
  const rows = document.querySelectorAll('[role="row"], tr')
  console.log(`\n找到 ${rows.length} 个行元素`)

  if (rows.length > 0) {
    console.log("\n前3行的结构:")
    Array.from(rows).slice(0, 3).forEach((row, i) => {
      console.log(`\n行 ${i}:`)
      console.log("- HTML:", row.innerHTML.substring(0, 300))
      console.log("- Classes:", row.className)

      const cells = row.querySelectorAll('[role="gridcell"], [role="cell"], td')
      console.log(`- 单元格数量: ${cells.length}`)

      if (cells.length > 0) {
        console.log("- 单元格内容:")
        Array.from(cells).forEach((cell, j) => {
          console.log(`  ${j}: ${cell.textContent?.trim().substring(0, 50)}`)
        })
      }
    })
  }

  console.log("\n=== 建议 ===")
  console.log("使用上面的信息更新 content.ts 中的选择器")
  console.log("当前使用的选择器: 'div[role=\"row\"]:not([role=\"rowgroup\"])'")
}

console.log("💡 提示: 在控制台运行 debugFBTable() 查看表格结构")

// ==================== 定义所有辅助函数 ====================

// 手动获取数据的函数
function getFBDataHelper() {
  console.log("🔄 手动获取数据...")
  try {
    const data = getTableData()
    console.log("✅ 获取成功:")
    console.table(data)
    return data
  } catch (error) {
    console.error("❌ 获取失败:", error)
    return []
  }
}

// 测试选择器的函数
function testSelectorsHelper() {
  console.log("=== 测试选择器 ===")

  const tests = [
    { name: "Rows", selector: 'div[role="row"]' },
    { name: "Data cells 1", selector: 'div._4lg0' },
    { name: "Data cells 2", selector: 'div._4lg5' },
    { name: "Data cells 3", selector: 'div._4lg6' },
    { name: "All data cells", selector: 'div._4lg0, div._4lg5, div._4lg6' },
    { name: "Campaign links", selector: 'a[href*="campaign"]' }
  ]

  tests.forEach(test => {
    const elements = document.querySelectorAll(test.selector)
    console.log(`${test.name}: ${elements.length} 个`)
  })

  // 显示前5个广告链接
  const links = document.querySelectorAll('a[href*="campaign"]')
  if (links.length > 0) {
    console.log("\n前5个广告链接:")
    Array.from(links).slice(0, 5).forEach((link, i) => {
      console.log(`  [${i}] ${link.textContent?.trim()} - ${link.getAttribute('href')?.substring(0, 80)}`)
    })
  }
}

// 添加到 content script 的全局作用域
;(globalThis as any).debugFBTable = debugFBTable
;(globalThis as any).getFBData = getFBDataHelper
;(globalThis as any).testSelectors = testSelectorsHelper

console.log("💡 提示: 运行 getFBData() 手动获取数据")
console.log("💡 提示: 运行 testSelectors() 测试选择器")

// ==================== 通过 postMessage 桥接页面上下文 ====================
// 这样用户可以在任何上下文中调用调试函数

window.addEventListener('message', (event) => {
  // 安全检查：只接受来自同一页面的消息
  if (event.source !== window) return

  const { action, payload } = event.data

  switch (action) {
    case 'testSelectors':
      const result = testSelectorsHelper()
      window.postMessage({ action: 'testSelectorsResult', result }, '*')
      break

    case 'getTableData':
      try {
        const data = getTableData()
        window.postMessage({ action: 'getTableDataResult', data }, '*')
      } catch (error) {
        window.postMessage({ action: 'getTableDataResult', error: String(error) }, '*')
      }
      break

    case 'debugTable':
      debugFBTable()
      break
  }
})

console.log("✅ 调试函数已就绪（content script 上下文）")
console.log("💡 在控制台运行以下命令测试:")
console.log("   window.postMessage({action: 'testSelectors'}, '*')")
console.log("   window.postMessage({action: 'getTableData'}, '*')")
console.log("   window.postMessage({action: 'debugTable'}, '*')")

// 添加便捷函数到页面（通过动态创建一个不可见的 iframe）
function injectHelperFunctions() {
  const helperScript = document.createElement('script')
  helperScript.textContent = `
    // 创建便捷函数
    window.fbTestSelectors = function() {
      window.postMessage({action: 'testSelectors'}, '*');
    };

    window.fbGetTableData = function() {
      window.postMessage({action: 'getTableData'}, '*');
    };

    window.fbDebugTable = function() {
      window.postMessage({action: 'debugTable'}, '*');
    };

    // 监听结果
    window.addEventListener('message', function handler(e) {
      if (e.data.action === 'testSelectorsResult') {
        console.log('=== 测试结果已在上面的 content script 上下文中显示 ===');
      } else if (e.data.action === 'getTableDataResult') {
        if (e.data.error) {
          console.error('错误:', e.data.error);
        } else if (e.data.data) {
          console.log('=== 获取的广告数据 ===');
          console.table(e.data.data);
        }
      }
    });

    console.log('✅ 快捷命令已添加!');
    console.log('💡 现在可以运行:');
    console.log('   fbTestSelectors()  - 测试选择器');
    console.log('   fbGetTableData()   - 获取数据');
    console.log('   fbDebugTable()     - 调试表格');
  `

  try {
    document.head.appendChild(helperScript)
    setTimeout(() => helperScript.remove(), 100)
  } catch (e) {
    console.log("⚠️  无法注入快捷命令（CSP限制），请使用扩展popup或切换上下文")
  }
}

// 延迟注入快捷命令
setTimeout(injectHelperFunctions, 3000)

// 初始化：自动应用保存的数据
autoApplyStoredData()
