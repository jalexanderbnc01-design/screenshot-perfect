# XELIME Social Manager — UI/UX Modernization

## Objective

Upgrade the existing XELIME Social Manager HTML application into a professional, modern, responsive social media management platform.

Use the supplied HTML as the existing application reference and functional specification.

This is an interface modernization and architectural improvement project, not a replacement of the existing application's functionality.

## Design Direction

Create a premium SaaS interface combining the design qualities of Linear, Notion, Metricool, Buffer and Adobe Creative Cloud.

Maintain the XELIME visual identity:

- Clean, sophisticated appearance.
- Minimal visual noise.
- White and soft-gray surfaces.
- Restrained orange and purple accents.
- Consistent typography and spacing.
- Platform-specific colors where appropriate.
- Light and dark appearance modes.

Avoid excessive gradients, oversized cards, unnecessary decorations and large areas of wasted space.

## Technical Architecture

Use:

- React and TypeScript.
- Tailwind CSS.
- shadcn/ui components.
- Lucide icons.
- Recharts for analytics.
- Reusable application components.
- Centralized application state.
- Persistent local storage with migration support.
- A modular API integration layer.

Preserve compatibility with existing JSON records wherever possible.

## Application Shell

Build a persistent application shell containing:

- Collapsible sidebar.
- Global search and command palette.
- Workspace selector.
- Notification center.
- Quick-create button.
- User and account controls.
- Auto-save indicator.
- Integration health indicator.

Allow individual workspaces to expand into fullscreen mode.

## Workspace Requirements

### Dashboard

Create an interactive dashboard containing customizable KPI cards, audience growth charts, connected account status, upcoming posts, campaign performance and quick actions.

### Content Planner

Create a visual content calendar supporting monthly, weekly and daily views. Include color-coded content pillars, drag-and-drop scheduling, filters and post previews.

### Publish / Schedule

Create a split-panel workspace.

Left panel:

- Post composer.
- Multi-platform destination selection.
- Account selection.
- Media attachments.
- Character limits.
- Platform-specific previews.
- Approval controls.

Right panel:

- Interactive Gantt-style publishing timeline.
- Platform grouping.
- Date navigation.
- Adjustable timeline scale.
- Resizable panels.
- Drag-and-drop scheduling.

### Analytics

Create a data-driven analytics workspace with date filters, interactive charts, follower snapshots, engagement calculations, post comparisons and content pillar analysis.

Clearly distinguish demonstration data from real collected metrics.

### Inbox & Comments

Create a three-column inbox interface containing message categories, conversation lists and conversation details with a reply editor.

### Engagement

Create a relationship management workspace with table, Kanban and activity timeline views. Include next actions, relationship outcomes, due dates and account relationships.

### Accounts

Create a professional Account Control Center with connection status, token expiration, publishing permissions, rate-limit information, queued posts and activity logs.

Use expandable account details panels.

### Assets & Media

Create a visual asset management workspace with grid and list views, thumbnails, metadata, licensing information, project collections, tags and linked posts.

### AI Assistant

Create an AI content workspace with tools for brainstorming, caption generation, article writing, platform adaptation, content analysis and campaign planning.

Clearly indicate when AI services are not connected.

### Blog Manager

Create a professional CMS-style workspace with article management, a rich-text or Markdown editor, live article previews, SEO controls, publishing status and static website export.

Preserve the ability to generate linked social media drafts.

### Reports

Create a report workspace with date ranges, metric comparisons, top-performing content and export controls.

### Campaigns

Create a campaign management workspace with goals, timelines, associated content, performance metrics and Kanban views.

### Templates

Create a searchable visual library of reusable social media and blog templates.

### Brand Kit

Create a brand identity manager containing colors, fonts, logos, tone of voice, biographies, hashtags and reusable brand assets.

### Automation

Create a visual workflow builder with triggers, conditions and actions.

Include publishing schedules, approval rules, synchronization schedules, execution logs and emergency stop controls.

Do not simulate successful external API executions.

### Settings

Preserve the existing centralized API & Integrations Manager.

Include configuration for:

- Bluesky
- Mastodon
- YouTube
- Instagram
- Facebook
- TikTok
- LinkedIn
- Reddit
- X

Preserve authentication settings, credential references, permissions, usage limits, spending controls, synchronization settings, diagnostics and backup controls.

Never expose raw API secrets in frontend code or browser storage.

## Preservation Requirements

Do not remove existing features, records, relationships, calculations, settings, publishing queues, blog exports or backup functionality.

Preserve the current application as a reference while implementing the upgraded interface.

Do not silently replace working features with nonfunctional UI components.

Do not represent disconnected APIs as connected.

## Implementation Process

1. Inspect the existing HTML application.
2. Inventory all existing pages, controls, data schemas and functionality.
3. Establish a reusable design system.
4. Rebuild the application shell.
5. Modernize each workspace individually.
6. Migrate existing data structures.
7. Verify feature parity.
8. Test navigation, editing, filtering, persistence, imports and exports.
9. Identify missing backend integrations.
10. Provide a final implementation report.

The finished application should feel like a unified professional social media operating system rather than a collection of disconnected dashboards.