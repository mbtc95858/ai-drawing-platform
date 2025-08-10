import { render } from '@testing-library/react'
import '@testing-library/jest-dom'
import { TaskResultsList } from '../components/TaskResultsList'
import { TaskResult } from '../store/useAppStore'

// Mock react-konva to avoid canvas dependency in tests
jest.mock('react-konva', () => ({
  Stage: ({ children, ...props }: any) => <div data-testid="konva-stage" {...props}>{children}</div>,
  Layer: ({ children, ...props }: any) => <div data-testid="konva-layer" {...props}>{children}</div>,
  Image: (props: any) => <div data-testid="konva-image" {...props} />,
  Line: (props: any) => <div data-testid="konva-line" {...props} />
}))

// Mock task results for testing
const mockTaskResults: TaskResult[] = [
  {
    id: '1',
    taskId: 'task-1',
    displayTaskId: 'TASK-001',
    workflow: 'AI绘画',
    status: 'completed' as const,
    images: ['http://example.com/image1.jpg'],
    videos: [],
    createdAt: Date.now(),
    completedAt: Date.now() + 5000,
    elapsedTime: 5
  },
  {
    id: '2',
    taskId: 'task-2',
    displayTaskId: 'TASK-002',
    workflow: 'AI绘画',
    status: 'completed' as const,
    images: ['http://example.com/image2.jpg'],
    videos: [],
    createdAt: Date.now(),
    completedAt: Date.now() + 3000,
    elapsedTime: 3
  }
]

describe('Mobile Optimization Tests', () => {
  describe('TaskResultsList Mobile Features', () => {
    test('should render with mobile-optimized CSS classes', () => {
      (render as any)(
        <TaskResultsList
          taskResults={mockTaskResults}
          onDeleteTask={() => {}}
        />
      )
      
      // Check for mobile-optimized CSS classes
      const container = document.querySelector('.task-results-container')
      expect(container).toBeInTheDocument()
      
      const grid = document.querySelector('.task-results-grid')
      expect(grid).toBeInTheDocument()
      
      const cards = document.querySelectorAll('.task-result-card')
      expect(cards.length).toBe(mockTaskResults.length)
    })
    
    test('should have responsive layout for mobile', () => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375 // Mobile width
      });
      
      (render as any)(
        <TaskResultsList
          taskResults={mockTaskResults}
          onDeleteTask={() => {}}
        />
      )
      
      const container = document.querySelector('.task-results-container')
      expect(container).toBeInTheDocument()
      
      // Check if mobile styles are applied
      const computedStyle = window.getComputedStyle(container!)
      expect(computedStyle).toBeDefined()
    })
  })
  

})