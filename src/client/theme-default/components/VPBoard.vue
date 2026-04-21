<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData } from '../composables/data'

interface Task {
  id: string
  content: string
  completed: boolean
  children?: Task[]
}

interface Board {
  id: string
  title: string
  date?: string
  charger?: string
  version?: string
  status?: '规划' | '进行' | '暂停' | '关闭'
  summary?: string
  tasks: Task[]
}

interface BoardData {
  boards: Board[]
}

const { page } = useData()

const boardData = computed<BoardData | undefined>(
  () => (page.value as any).boardData
)

const showCompletedMap = ref<Map<string, boolean>>(new Map())

function shouldShowCompleted(boardId: string, completed: boolean): boolean {
  if (!completed) return true
  const showCompleted = showCompletedMap.value.get(boardId)
  return showCompleted ?? false
}

function toggleShowCompleted(boardId: string) {
  const current = showCompletedMap.value.get(boardId) ?? false
  showCompletedMap.value.set(boardId, !current)
}

const focusedBoard = ref<Board | null>(null)

function focusBoard(board: Board) {
  focusedBoard.value = board
}

function closeFocus() {
  focusedBoard.value = null
}

const STATUS_COLORS: Record<string, string> = {
  '规划': '#909399',
  '进行': '#409eff',
  '暂停': '#e6a23c',
  '关闭': '#67c23a'
}

function getStatusColor(status?: string): string {
  if (!status) return '#909399'
  return STATUS_COLORS[status] || '#909399'
}

function countTasks(board: Board): { total: number; completed: number } {
  let total = 0
  let completed = 0

  function count(tasks: Task[]) {
    for (const task of tasks) {
      total++
      if (task.completed) completed++
      if (task.children) count(task.children)
    }
  }

  count(board.tasks)
  return { total, completed }
}
</script>

<template>
  <div class="VPBoard" v-if="boardData">
    <div class="board-container">
      <div
        v-for="board in boardData.boards"
        :key="board.id"
        class="board"
      >
        <div class="board-header">
          <span
            v-if="board.status"
            class="board-status"
            :style="{ backgroundColor: getStatusColor(board.status) }"
          >
            {{ board.status }}
          </span>
          <h3 class="board-title">{{ board.title }}
            <span v-if="board.version">({{ board.version }})</span>
          </h3>
          <div class="board-meta" >
            <span v-if="board.date" class="meta-item">
              <span class="meta-value">{{ board.date }}</span>
            </span>
            <span v-if="board.charger" class="meta-item">
              <span class="meta-value">{{ board.charger }}</span>
            </span>
          </div>
          <p class="board-summary" v-if="board.summary">{{ board.summary }}</p>
        </div>

        <div class="board-tasks">
          <div class="timeline">
            <div
              v-for="task in board.tasks"
              :key="task.id"
              class="timeline-item"
              :class="{ completed: task.completed }"
              v-show="shouldShowCompleted(board.id, task.completed)"
            >
              <div class="timeline-marker">
                <span v-if="task.completed" class="marker-checked">✓</span>
                <span v-else class="marker-dot"></span>
              </div>
              <div class="timeline-content">
                <span class="task-text">{{ task.content }}</span>
                <div class="task-children" v-if="task.children && task.children.length">
                  <div
                    v-for="child in task.children"
                    :key="child.id"
                    class="timeline-item child-task"
                    :class="{ completed: child.completed }"
                    v-show="shouldShowCompleted(board.id, child.completed)"
                  >
                    <div class="timeline-marker">
                      <span v-if="child.completed" class="marker-checked">✓</span>
                      <span v-else class="marker-dot"></span>
                    </div>
                    <span class="task-text">{{ child.content }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="board-footer">
          <div class="task-progress">
            <span class="progress-text">
              {{ countTasks(board).completed }}/{{ countTasks(board).total }}
            </span>
            <div class="progress-bar">
              <div
                class="progress-fill"
                :style="{
                  width: countTasks(board).total > 0
                    ? (countTasks(board).completed / countTasks(board).total * 100) + '%'
                    : '0%'
                }"
              ></div>
            </div>
          </div>
          <div class="board-actions">
            <button
              class="action-btn"
              @click="toggleShowCompleted(board.id)"
            >
              {{ showCompletedMap.get(board.id) ? '隐藏' : '显示' }}已完成
            </button>
            <button class="action-btn" @click="focusBoard(board)">聚焦</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Focus Modal -->
    <Teleport to="body">
      <div class="focus-modal" v-if="focusedBoard" @click.self="closeFocus">
        <div class="focus-modal-content">
          <button class="modal-close" @click="closeFocus">×</button>
          <div class="focus-left">
            <h2 class="focus-title">{{ focusedBoard.title }}</h2>
            <div class="focus-meta">
              <div v-if="focusedBoard.date" class="focus-meta-item">
                <span class="focus-meta-label">日期</span>
                <span class="focus-meta-value">{{ focusedBoard.date }}</span>
              </div>
              <div v-if="focusedBoard.charger" class="focus-meta-item">
                <span class="focus-meta-label">负责人</span>
                <span class="focus-meta-value">{{ focusedBoard.charger }}</span>
              </div>
              <div v-if="focusedBoard.version" class="focus-meta-item">
                <span class="focus-meta-label">版本</span>
                <span class="focus-meta-value">{{ focusedBoard.version }}</span>
              </div>
              <div v-if="focusedBoard.status" class="focus-meta-item">
                <span class="focus-meta-label">状态</span>
                <span
                  class="focus-meta-status"
                  :style="{ backgroundColor: getStatusColor(focusedBoard.status) }"
                >
                  {{ focusedBoard.status }}
                </span>
              </div>
            </div>
            <p class="focus-summary" v-if="focusedBoard.summary">
              {{ focusedBoard.summary }}
            </p>
            <div class="focus-progress">
              <span class="progress-label">进度</span>
              <span class="progress-value">
                {{ countTasks(focusedBoard).completed }}/{{ countTasks(focusedBoard).total }}
              </span>
              <div class="focus-progress-bar">
                <div
                  class="focus-progress-fill"
                  :style="{
                    width: countTasks(focusedBoard).total > 0
                      ? (countTasks(focusedBoard).completed / countTasks(focusedBoard).total * 100) + '%'
                      : '0%'
                  }"
                ></div>
              </div>
            </div>
          </div>
          <div class="focus-right">
            <div class="focus-tasks">
              <div
                v-for="task in focusedBoard.tasks"
                :key="task.id"
                class="focus-task-item"
                :class="{ completed: task.completed }"
              >
                <span class="focus-task-checkbox">
                  <span v-if="task.completed" class="checkbox-checked">✓</span>
                  <span v-else class="checkbox-unchecked"></span>
                </span>
                <span class="focus-task-content">{{ task.content }}</span>
                <div class="focus-task-children" v-if="task.children && task.children.length">
                  <div
                    v-for="child in task.children"
                    :key="child.id"
                    class="focus-task-item child-task"
                    :class="{ completed: child.completed }"
                  >
                    <span class="focus-task-checkbox">
                      <span v-if="child.completed" class="checkbox-checked">✓</span>
                      <span v-else class="checkbox-unchecked"></span>
                    </span>
                    <span class="focus-task-content">{{ child.content }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.VPBoard {
  padding: 24px;
  width: 100%;
  max-width: 1450px;
  margin: 0 auto;
}

.board-container {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  /* justify-content: space-between; */
}

.board {
  width: 330px;
  height: 450px;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

.dark .board {
  background: rgba(30, 30, 30, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}

.board-header {
  position: relative;
  padding: 20px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.2);
}

.board-status {
  position: absolute;
  top: 16px;
  right: 16px;
  padding: 4px 12px;
  border-radius: 20px;
  color: white;
  font-size: 12px;
  font-weight: 500;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.board-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 8px 0;
  color: var(--vp-c-text-1);
}

.board-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.meta-label {
  color: var(--vp-c-text-2);
}

.meta-value {
  color: var(--vp-c-text-1);
}

.meta-status {
  padding: 2px 8px;
  border-radius: 4px;
  color: white;
  font-size: 12px;
}

.board-summary {
  font-size: 13px;
  color: var(--vp-c-text-2);
  margin: 0;
  line-height: 1.5;
}

.board-tasks {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px;
}

.timeline {
  position: relative;
  padding-left: 20px;
}

.timeline::before {
  content: '';
  position: absolute;
  left: 5px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(to bottom, rgba(64, 158, 255, 0.3), rgba(64, 158, 255, 0.1));
}

.timeline-item {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 8px 0;
  font-size: 14px;
  color: var(--vp-c-text-1);
}

.timeline-marker {
  position: absolute;
  left: -20px;
  top: 10px;
  width: 14px;
  height: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  border-radius: 50%;
  z-index: 1;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.dark .timeline-marker {
  background: rgba(50, 50, 50, 0.8);
}

.marker-checked {
  width: 14px;
  height: 14px;
  background: linear-gradient(135deg, #409eff, #67c23a);
  border-radius: 50%;
  color: white;
  font-size: 8px;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.4);
}

.marker-dot {
  width: 10px;
  height: 10px;
  border: 2px solid rgba(64, 158, 255, 0.5);
  border-radius: 50%;
  background: transparent;
}

.timeline-content {
  flex: 1;
  line-height: 1.5;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
  border: 1px solid rgba(128, 128, 128, 0.1);
}

.dark .timeline-content {
  background: rgba(255, 255, 255, 0.02);
}

.timeline-item.completed .task-text {
  text-decoration: line-through;
  color: var(--vp-c-text-3);
}

.task-children {
  width: 100%;
  padding-left: 20px;
  margin-top: 4px;
  position: relative;
}

.task-children::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(to bottom, rgba(103, 194, 58, 0.3), rgba(103, 194, 58, 0.1));
}

.child-task {
  padding: 4px 0;
  font-size: 13px;
}

.board-footer {
  padding: 14px 16px;
  border-top: 1px solid rgba(128, 128, 128, 0.2);
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: rgba(255, 255, 255, 0.02);
}

.task-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-text {
  font-size: 12px;
  color: var(--vp-c-text-2);
  min-width: 40px;
}

.progress-bar {
  flex: 1;
  height: 4px;
  background: rgba(128, 128, 128, 0.2);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #409eff, #67c23a);
  border-radius: 2px;
  transition: width 0.3s ease;
  box-shadow: 0 0 8px rgba(64, 158, 255, 0.3);
}

.board-actions {
  display: flex;
  gap: 8px;
}

.action-btn {
  flex: 1;
  padding: 8px 12px;
  font-size: 12px;
  border: 1px solid rgba(128, 128, 128, 0.3);
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  border-radius: 8px;
  cursor: pointer;
  color: var(--vp-c-text-1);
  transition: all 0.2s;
  font-weight: 500;
}

.dark .action-btn {
  background: rgba(60, 60, 60, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.action-btn:hover {
  background: rgba(255, 255, 255, 0.8);
  border-color: rgba(64, 158, 255, 0.5);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

/* Focus Modal */
.focus-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.focus-modal-content {
  width: 90%;
  max-width: 1200px;
  height: 80vh;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  display: flex;
  overflow: hidden;
  position: relative;
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.25);
}

.dark .focus-modal-content {
  background: rgba(30, 30, 30, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.modal-close {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 36px;
  height: 36px;
  border: none;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-radius: 50%;
  cursor: pointer;
  font-size: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--vp-c-text-1);
  z-index: 1;
  transition: all 0.2s;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.modal-close:hover {
  background: rgba(255, 255, 255, 0.9);
  transform: scale(1.1);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
}

.dark .modal-close:hover {
  background: rgba(80, 80, 80, 0.9);
}

.focus-left {
  width: 30%;
  padding: 40px;
  border-right: 1px solid rgba(128, 128, 128, 0.2);
  overflow-y: auto;
  background: rgba(255, 255, 255, 0.4);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.dark .focus-left {
  background: rgba(40, 40, 40, 0.6);
}

.focus-title {
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 32px 0;
  color: var(--vp-c-text-1);
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.08);
  line-height: 1.3;
}

.focus-meta {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 32px;
  padding: 20px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.dark .focus-meta {
  background: rgba(60, 60, 60, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.focus-meta-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.focus-meta-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--vp-c-text-2);
}

.focus-meta-value {
  font-size: 15px;
  font-weight: 500;
  color: var(--vp-c-text-1);
}

.focus-meta-status {
  display: inline-block;
  padding: 6px 14px;
  border-radius: 20px;
  color: white;
  font-size: 13px;
  font-weight: 500;
  width: fit-content;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.focus-summary {
  font-size: 14px;
  color: var(--vp-c-text-2);
  line-height: 1.7;
  margin: 0 0 28px 0;
  padding: 16px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.dark .focus-summary {
  background: rgba(60, 60, 60, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.focus-progress {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.progress-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--vp-c-text-2);
}

.progress-value {
  font-size: 15px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.focus-progress-bar {
  height: 8px;
  background: rgba(128, 128, 128, 0.2);
  border-radius: 4px;
  overflow: hidden;
}

.focus-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #409eff, #67c23a);
  border-radius: 4px;
  transition: width 0.3s ease;
  box-shadow: 0 0 12px rgba(64, 158, 255, 0.4);
}

.focus-right {
  width: 70%;
  padding: 40px;
  overflow-y: auto;
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.dark .focus-right {
  background: rgba(255, 255, 255, 0.02);
}

.focus-tasks {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.focus-task-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 18px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  font-size: 15px;
  color: var(--vp-c-text-1);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

.dark .focus-task-item {
  background: rgba(50, 50, 50, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.focus-task-item.completed .focus-task-content {
  text-decoration: line-through;
  color: var(--vp-c-text-3);
}

.focus-task-checkbox {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  border-radius: 50%;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.dark .focus-task-checkbox {
  background: rgba(80, 80, 80, 0.8);
}

.focus-task-checkbox .checkbox-checked {
  font-size: 12px;
  color: #67c23a;
}

.focus-task-checkbox .checkbox-unchecked {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(64, 158, 255, 0.5);
  border-radius: 50%;
}

.focus-task-content {
  flex: 1;
  line-height: 1.5;
}

.focus-task-children {
  width: 100%;
  padding-left: 32px;
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.focus-task-children .focus-task-item {
  background: rgba(255, 255, 255, 0.4);
  border: 1px solid rgba(128, 128, 128, 0.15);
  padding: 10px 14px;
  font-size: 14px;
  box-shadow: none;
}

.dark .focus-task-children .focus-task-item {
  background: rgba(40, 40, 40, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.05);
}
</style>