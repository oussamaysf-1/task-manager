package com.todo.taskmanager.service;

import com.todo.taskmanager.dto.TaskMapper;
import com.todo.taskmanager.dto.TaskRequest;
import com.todo.taskmanager.dto.TaskResponse;
import com.todo.taskmanager.exception.ResourceNotFoundException;
import com.todo.taskmanager.model.Task;
import com.todo.taskmanager.model.TaskPriority;
import com.todo.taskmanager.repository.TaskRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TaskServiceImplTest {

    @Mock
    private TaskRepository taskRepository;

    @Spy
    private TaskMapper taskMapper = new TaskMapper();

    @InjectMocks
    private TaskServiceImpl taskService;

    private Task task;
    private TaskRequest request;
    private final String USERNAME = "john_doe";

    @BeforeEach
    void setUp() {
        // Setup Security Context
        Authentication authentication = mock(Authentication.class);
        SecurityContext securityContext = mock(SecurityContext.class);
        when(securityContext.getAuthentication()).thenReturn(authentication);
        when(authentication.getName()).thenReturn(USERNAME);
        SecurityContextHolder.setContext(securityContext);

        task = Task.builder()
                .id(1L)
                .title("Test Task")
                .description("Test Description")
                .completed(false)
                .priority(TaskPriority.MEDIUM)
                .username(USERNAME)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();

        request = TaskRequest.builder()
                .title("Test Task")
                .description("Test Description")
                .completed(false)
                .priority(TaskPriority.MEDIUM)
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createTask_ShouldReturnSavedTaskResponse() {
        when(taskRepository.save(any(Task.class))).thenReturn(task);

        TaskResponse response = taskService.createTask(request);

        assertNotNull(response);
        assertEquals(task.getId(), response.getId());
        assertEquals(task.getTitle(), response.getTitle());
        verify(taskRepository, times(1)).save(any(Task.class));
    }

    @Test
    void getTaskById_WhenIdExists_ShouldReturnTaskResponse() {
        when(taskRepository.findByIdAndUsername(1L, USERNAME)).thenReturn(Optional.of(task));

        TaskResponse response = taskService.getTaskById(1L);

        assertNotNull(response);
        assertEquals(task.getId(), response.getId());
        assertEquals(task.getTitle(), response.getTitle());
        verify(taskRepository, times(1)).findByIdAndUsername(1L, USERNAME);
    }

    @Test
    void getTaskById_WhenIdDoesNotExist_ShouldThrowResourceNotFoundException() {
        when(taskRepository.findByIdAndUsername(1L, USERNAME)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> taskService.getTaskById(1L));
        verify(taskRepository, times(1)).findByIdAndUsername(1L, USERNAME);
    }

    @Test
    void getAllTasks_ShouldReturnFilteredAndSortedTasks() {
        Task taskHigh = Task.builder()
                .id(2L)
                .title("High Priority Task")
                .completed(false)
                .priority(TaskPriority.HIGH)
                .username(USERNAME)
                .createdAt(LocalDateTime.now().minusDays(1))
                .build();

        Task taskCompleted = Task.builder()
                .id(3L)
                .title("Completed Task")
                .completed(true)
                .priority(TaskPriority.MEDIUM)
                .username(USERNAME)
                .createdAt(LocalDateTime.now())
                .build();

        when(taskRepository.findByUsername(USERNAME)).thenReturn(Arrays.asList(task, taskHigh, taskCompleted));

        // Test filter: completed = false
        List<TaskResponse> activeTasks = taskService.getAllTasks(false, null, null);
        assertEquals(2, activeTasks.size());
        assertEquals("High Priority Task", activeTasks.get(0).getTitle()); // High priority should come first

        // Test filter: completed = true
        List<TaskResponse> completedTasks = taskService.getAllTasks(true, null, null);
        assertEquals(1, completedTasks.size());
        assertTrue(completedTasks.get(0).isCompleted());

        // Test filter: priority = HIGH
        List<TaskResponse> highTasks = taskService.getAllTasks(null, "HIGH", null);
        assertEquals(1, highTasks.size());
        assertEquals(TaskPriority.HIGH, highTasks.get(0).getPriority());

        // Test filter: search = "High"
        List<TaskResponse> searchedTasks = taskService.getAllTasks(null, null, "High");
        assertEquals(1, searchedTasks.size());
        assertEquals("High Priority Task", searchedTasks.get(0).getTitle());
    }

    @Test
    void updateTask_WhenIdExists_ShouldReturnUpdatedTaskResponse() {
        when(taskRepository.findByIdAndUsername(1L, USERNAME)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenReturn(task);

        request.setTitle("Updated Title");
        TaskResponse response = taskService.updateTask(1L, request);

        assertNotNull(response);
        assertEquals("Updated Title", response.getTitle());
        verify(taskRepository, times(1)).findByIdAndUsername(1L, USERNAME);
        verify(taskRepository, times(1)).save(any(Task.class));
    }

    @Test
    void toggleTaskCompletion_WhenIdExists_ShouldInvertCompletedStatus() {
        when(taskRepository.findByIdAndUsername(1L, USERNAME)).thenReturn(Optional.of(task));
        when(taskRepository.save(any(Task.class))).thenReturn(task);

        assertFalse(task.isCompleted());
        TaskResponse response = taskService.toggleTaskCompletion(1L);

        assertNotNull(response);
        assertTrue(response.isCompleted());
        verify(taskRepository, times(1)).findByIdAndUsername(1L, USERNAME);
        verify(taskRepository, times(1)).save(any(Task.class));
    }

    @Test
    void deleteTask_WhenIdExists_ShouldInvokeDelete() {
        when(taskRepository.findByIdAndUsername(1L, USERNAME)).thenReturn(Optional.of(task));
        doNothing().when(taskRepository).delete(task);

        assertDoesNotThrow(() -> taskService.deleteTask(1L));

        verify(taskRepository, times(1)).findByIdAndUsername(1L, USERNAME);
        verify(taskRepository, times(1)).delete(task);
    }
}
