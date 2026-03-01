// 广告系列数据类型
export interface CampaignData {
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

// 存储数据类型
export interface StoredData {
  version: string  // 用于未来迁移
  timestamp: number
  url: string  // Facebook 页面 URL
  campaigns: CampaignData[]
}

// API 响应类型
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
}
