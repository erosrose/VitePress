import type Token from 'markdown-it/lib/token.mjs'

export interface Task {
  id: string
  content: string
  completed: boolean
  children?: Task[]
}

export interface Board {
  id: string
  title: string
  date?: string
  charger?: string
  version?: string
  status?: '规划' | '进行' | '暂停' | '关闭'
  summary?: string
  tasks: Task[]
}

export interface BoardData {
  boards: Board[]
}

interface ParsingBoard {
  id: string
  title: string
  date?: string
  charger?: string
  version?: string
  status?: '规划' | '进行' | '暂停' | '关闭'
  summary?: string
  tasks: Task[]
  currentTask: Task | null
  taskIdCounter: number
}

const STATUS_MAP: Record<string, Board['status']> = {
  规划: '规划',
  进行: '进行',
  暂停: '暂停',
  关闭: '关闭',
  planning: '规划',
  in_progress: '进行',
  paused: '暂停',
  closed: '关闭'
}

function generateTaskId(boardId: string, counter: number): string {
  return `${boardId}-task-${counter}`
}

function extractText(tokens: Token[]): string {
  let text = ''
  for (const t of tokens) {
    // Skip zero-width space tokens added by anchor plugin for permalinks
    if (t.meta?.isPermalinkSymbol) continue
    // Skip s_open and s_close tags (strikethrough markers)
    if (t.type === 's_open' || t.type === 's_close') {
      continue
    }
    if (
      t.type === 'text' ||
      t.type === 'code_inline' ||
      t.type === 'html_inline'
    ) {
      text += t.content
    }
  }
  // Clean up any zero-width space characters or entities
  return text.replace(
    /\u200b|\u200d|\ufeff|&#8203;|&#x200B;|&#x200D;|&#FEFF;/g,
    ''
  )
}

function hasStrikethrough(tokens: Token[]): boolean {
  return tokens.some((t) => t.type === 's_open' || t.type === 's_close')
}

function hasCheckboxChecked(tokens: Token[]): boolean {
  const text = extractText(tokens)
  return /^\s*\[[xX]\]\s*/.test(text)
}

function extractTaskContent(tokens: Token[]): string {
  let text = ''
  for (const t of tokens) {
    if (t.meta?.isPermalinkSymbol) continue
    if (t.type === 's_open' || t.type === 's_close') continue
    if (
      t.type === 'text' ||
      t.type === 'code_inline' ||
      t.type === 'html_inline'
    ) {
      // Remove checkbox markers from content
      text += t.content
        .replace(/^\s*\[[xX]\]\s*/, '')
        .replace(/^\s*\[\s*\]\s*/, '')
    }
  }
  return text
    .replace(/\u200b|\u200d|\ufeff|&#8203;|&#x200B;|&#x200D;|&#FEFF;/g, '')
    .trim()
}

function extractLines(tokens: Token[]): string[] {
  const lines: string[] = []
  let currentLine = ''
  for (const t of tokens) {
    if (t.meta?.isPermalinkSymbol) continue
    if (t.type === 'softbreak' || t.type === 'hardbreak') {
      if (currentLine.trim()) lines.push(currentLine.trim())
      currentLine = ''
    } else if (
      t.type === 'text' ||
      t.type === 'code_inline' ||
      t.type === 'html_inline'
    ) {
      currentLine += t.content
    }
  }
  if (currentLine.trim()) lines.push(currentLine.trim())
  return lines
}

function parseBlockquote(
  content: string
): { type: string; value: string } | null {
  const trimmed = content.trim()
  const dateMatch = trimmed.match(/^date:\s*(.+)/i)
  if (dateMatch) return { type: 'date', value: dateMatch[1].trim() }

  const chargerMatch = trimmed.match(/^charger:\s*(.+)/i)
  if (chargerMatch) return { type: 'charger', value: chargerMatch[1].trim() }

  const versionMatch = trimmed.match(/^version:\s*(.+)/i)
  if (versionMatch) return { type: 'version', value: versionMatch[1].trim() }

  const statusMatch = trimmed.match(/^status:\s*(.+)/i)
  if (statusMatch) {
    const statusValue = statusMatch[1].trim()
    const status =
      STATUS_MAP[statusValue] ?? STATUS_MAP[statusValue.toLowerCase()]
    if (status) return { type: 'status', value: status }
  }

  return null
}

function parseTaskList(
  tokens: Token[],
  startIdx: number,
  board: ParsingBoard
): number {
  let i = startIdx
  let currentTask: Task | null = null

  while (i < tokens.length) {
    const token = tokens[i]

    if (token.type === 'list_item_open') {
      // Collect list item content first
      const contentTokens: Token[] = []
      let checkIdx = i + 1
      while (
        checkIdx < tokens.length &&
        tokens[checkIdx].type !== 'list_item_close'
      ) {
        if (tokens[checkIdx].type === 'inline') {
          contentTokens.push(...(tokens[checkIdx].children || []))
        }
        checkIdx++
      }

      // Check for strikethrough (~~text~~) - indicates completed
      const isStrikethrough = hasStrikethrough(contentTokens)
      // Check for checkbox [x] - indicates completed
      const isCheckboxChecked = hasCheckboxChecked(contentTokens)

      const task: Task = {
        id: generateTaskId(board.id, board.taskIdCounter++),
        content: extractTaskContent(contentTokens),
        completed: isStrikethrough || isCheckboxChecked
      }

      // Handle nested lists - skip to after nested list
      if (
        tokens[i + 1] &&
        (tokens[i + 1].type === 'bullet_list_open' ||
          tokens[i + 1].type === 'ordered_list_open')
      ) {
        task.children = []
        i = parseTaskList(tokens, i + 1, { ...board, currentTask: task })
      } else {
        i = checkIdx + 1 // Move past list_item_close
      }

      if (board.currentTask && board.currentTask.children) {
        board.currentTask.children.push(task)
      } else {
        board.tasks.push(task)
      }
      currentTask = task
      board.currentTask = task
      continue
    } else if (token.type === 'list_item_close') {
      board.currentTask = null
      i++
    } else if (
      token.type === 'bullet_list_close' ||
      token.type === 'ordered_list_close'
    ) {
      return i
    } else if (token.type === 'paragraph_open') {
      // Collect paragraph content
      i++
      const contentTokens: Token[] = []
      while (i < tokens.length && tokens[i].type !== 'paragraph_close') {
        if (tokens[i].type === 'inline') {
          contentTokens.push(...(tokens[i].children || []))
        }
        i++
      }
      const text = extractText(contentTokens).trim()
      if (text && currentTask) {
        currentTask.content = text
      }
    } else {
      i++
    }
  }

  return i
}

export function extractBoardData(tokens: Token[]): BoardData {
  const boards: Board[] = []
  let i = 0
  let boardIdCounter = 0

  while (i < tokens.length) {
    const token = tokens[i]

    if (token.type === 'heading_open' && token.tag === 'h2') {
      // Extract heading content
      i++
      const titleTokens: Token[] = []
      while (i < tokens.length && tokens[i].type !== 'heading_close') {
        if (tokens[i].type === 'inline') {
          titleTokens.push(...(tokens[i].children || []))
        }
        i++
      }
      const title = extractText(titleTokens).trim()

      const board: ParsingBoard = {
        title,
        id: `board-${boardIdCounter++}`,
        tasks: [],
        currentTask: null,
        taskIdCounter: 0
      }

      // Parse content until next h2 or end
      i++
      let foundSummary = false
      while (i < tokens.length) {
        const currToken = tokens[i]

        if (currToken.type === 'heading_open' && currToken.tag === 'h2') {
          break // Next board starts
        }

        if (currToken.type === 'blockquote_open') {
          i++
          const quoteTokens: Token[] = []
          while (i < tokens.length && tokens[i].type !== 'blockquote_close') {
            if (tokens[i].type === 'inline') {
              quoteTokens.push(...(tokens[i].children || []))
            }
            i++
          }
          const lines = extractLines(quoteTokens)
          for (const lineContent of lines) {
            const parsed = parseBlockquote(lineContent)
            if (parsed) {
              if (parsed.type === 'date') board.date = parsed.value
              else if (parsed.type === 'charger') board.charger = parsed.value
              else if (parsed.type === 'version') board.version = parsed.value
              else if (parsed.type === 'status')
                board.status = parsed.value as Board['status']
            }
          }
        } else if (
          currToken.type === 'bullet_list_open' ||
          currToken.type === 'ordered_list_open'
        ) {
          i = parseTaskList(tokens, i, board)
          continue
        } else if (currToken.type === 'paragraph_open' && !foundSummary) {
          // First paragraph outside blockquote and list is the summary
          i++
          const paraTokens: Token[] = []
          while (i < tokens.length && tokens[i].type !== 'paragraph_close') {
            if (tokens[i].type === 'inline') {
              paraTokens.push(...(tokens[i].children || []))
            }
            i++
          }
          const text = extractText(paraTokens).trim()
          if (text) {
            board.summary = text
            foundSummary = true
          }
          continue
        }

        i++
      }

      boards.push({
        id: board.id,
        title: board.title,
        date: board.date,
        charger: board.charger,
        version: board.version,
        status: board.status,
        summary: board.summary,
        tasks: board.tasks
      })
      continue
    }

    i++
  }

  return { boards }
}
