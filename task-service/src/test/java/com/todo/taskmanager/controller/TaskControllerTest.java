package com.todo.taskmanager.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.todo.taskmanager.config.JwtAuthenticationFilter;
import com.todo.taskmanager.config.SecurityConfig;
import com.todo.taskmanager.dto.TaskRequest;
import com.todo.taskmanager.dto.TaskResponse;
import com.todo.taskmanager.exception.GlobalExceptionHandler;
import com.todo.taskmanager.model.TaskPriority;
import com.todo.taskmanager.service.TaskService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.SecurityAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.Arrays;

import static org.hamcrest.CoreMatchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = TaskController.class,
        excludeAutoConfiguration = SecurityAutoConfiguration.class,
        excludeFilters = {
                @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = SecurityConfig.class),
                @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = JwtAuthenticationFilter.class)
        }
)
@Import(GlobalExceptionHandler.class)
@AutoConfigureMockMvc(addFilters = false)
class TaskControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private TaskService taskService;

    @Autowired
    private ObjectMapper objectMapper;

    private TaskResponse taskResponse;
    private TaskRequest validRequest;
    private TaskRequest invalidRequest;

    @BeforeEach
    void setUp() {
        taskResponse = TaskResponse.builder()
                .id(1L)
                .title("Test Task")
                .description("Test Description")
                .completed(false)
                .priority(TaskPriority.MEDIUM)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();

        validRequest = TaskRequest.builder()
                .title("Test Task")
                .description("Test Description")
                .completed(false)
                .priority(TaskPriority.MEDIUM)
                .build();

        invalidRequest = TaskRequest.builder()
                .title("") // Invalid: Blank title
                .priority(null) // Invalid: Null priority
                .build();
    }

    @Test
    void getAllTasks_ShouldReturnTaskList() throws Exception {
        when(taskService.getAllTasks(any(), any(), any())).thenReturn(Arrays.asList(taskResponse));

        mockMvc.perform(get("/api/tasks")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size()", is(1)))
                .andExpect(jsonPath("$[0].title", is(taskResponse.getTitle())))
                .andExpect(jsonPath("$[0].priority", is(taskResponse.getPriority().toString())));

        verify(taskService, times(1)).getAllTasks(any(), any(), any());
    }

    @Test
    void getTaskById_WhenExists_ShouldReturnTask() throws Exception {
        when(taskService.getTaskById(1L)).thenReturn(taskResponse);

        mockMvc.perform(get("/api/tasks/{id}", 1L)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title", is(taskResponse.getTitle())))
                .andExpect(jsonPath("$.id", is(1)));

        verify(taskService, times(1)).getTaskById(1L);
    }

    @Test
    void createTask_WithValidBody_ShouldReturnCreated() throws Exception {
        when(taskService.createTask(any(TaskRequest.class))).thenReturn(taskResponse);

        mockMvc.perform(post("/api/tasks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title", is(taskResponse.getTitle())))
                .andExpect(jsonPath("$.id", is(1)));

        verify(taskService, times(1)).createTask(any(TaskRequest.class));
    }

    @Test
    void createTask_WithInvalidBody_ShouldReturnBadRequest() throws Exception {
        mockMvc.perform(post("/api/tasks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Validation Failed")))
                .andExpect(jsonPath("$.errors.title").exists())
                .andExpect(jsonPath("$.errors.priority").exists());

        verify(taskService, never()).createTask(any());
    }

    @Test
    void updateTask_WithValidBody_ShouldReturnOk() throws Exception {
        when(taskService.updateTask(eq(1L), any(TaskRequest.class))).thenReturn(taskResponse);

        mockMvc.perform(put("/api/tasks/{id}", 1L)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title", is(taskResponse.getTitle())));

        verify(taskService, times(1)).updateTask(eq(1L), any(TaskRequest.class));
    }

    @Test
    void toggleTaskCompletion_ShouldReturnUpdatedTask() throws Exception {
        taskResponse.setCompleted(true);
        when(taskService.toggleTaskCompletion(1L)).thenReturn(taskResponse);

        mockMvc.perform(patch("/api/tasks/{id}/toggle", 1L)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed", is(true)));

        verify(taskService, times(1)).toggleTaskCompletion(1L);
    }

    @Test
    void deleteTask_ShouldReturnNoContent() throws Exception {
        doNothing().when(taskService).deleteTask(1L);

        mockMvc.perform(delete("/api/tasks/{id}", 1L)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isNoContent());

        verify(taskService, times(1)).deleteTask(1L);
    }
}
