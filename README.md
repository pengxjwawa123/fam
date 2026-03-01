# Facebook Ads Manager 表格数据插件

这是一个用于 Facebook Ads Manager 的浏览器扩展，可以获取页面表格数据并进行自定义替换。

## 功能特性

- ✅ **获取表格数据** - 从 Facebook Ads Manager 页面提取广告系列数据
- ✅ **编辑数据** - 在弹窗中查看和编辑广告系列信息
- ✅ **替换数据** - 将修改后的数据替换回页面表格
- ✅ **添加/删除** - 支持添加新的广告系列或删除现有条目

## 安装方法

### 开发模式

1. 安装依赖：
```bash
npm install
```

2. 启动开发服务器：
```bash
npm run dev
```

3. 在浏览器中加载扩展：
   - 打开 Chrome 浏览器
   - 访问 `chrome://extensions/`
   - 启用"开发者模式"
   - 点击"加载已解压的扩展程序"
   - 选择项目中的 `build/chrome-mv3-dev` 文件夹

### 生产构建

```bash
npm run build
```

构建产物在 `build/chrome-mv3-prod` 目录。

## 使用说明

### 1. 获取页面数据

1. 访问 [Facebook Ads Manager](https://adsmanager.facebook.com/adsmanager/manage/campaigns)
2. 确保页面已加载广告系列表格
3. 点击浏览器扩展图标打开弹窗
4. 点击"📥 获取页面数据"按钮

### 2. 编辑数据

1. 数据获取后，点击"✏️ 编辑模式"按钮
2. 直接在表格中修改数据
3. 使用"➕ 添加"按钮创建新广告系列
4. 使用"🗑️"按钮删除条目

### 3. 替换页面数据

1. 完成编辑后，点击"✓ 完成编辑"
2. 点击"🔄 替换页面数据"按钮
3. 页面表格将使用修改后的数据更新

## 数据字段

每个广告系列包含以下字段：

- **名称** - 广告系列名称
- **状态** - 活跃/暂停/已完成
- **预算** - 预算金额
- **结果** - 转化结果数
- **触达** - 触达人数（自动计算）
- **展示** - 展示次数（自动计算）
- **单次成效费用** - CPA（自动计算）

## 技术栈

- **Plasmo** - 浏览器扩展框架
- **React** - UI 框架
- **TypeScript** - 类型安全
- **CSS** - 样式

## 项目结构

```
c-fb/
├── content.tsx      # 内容脚本（页面数据获取和替换）
├── popup.tsx        # 弹窗界面
├── style.css        # 弹窗样式
├── types.ts         # TypeScript 类型定义
├── package.json
└── tsconfig.json
```

## 开发命令

### 启动开发服务器

```bash
npm run dev
```

### 构建生产版本

```bash
npm run build
```

### 打包扩展

```bash
npm run package
```

## 注意事项

- 内容脚本仅在 Facebook Ads Manager 页面激活
- 如果表格结构发生变化，可能需要更新选择器
- 数据替换后刷新页面将恢复原始数据

## License

MIT
# fam
