package com.todo.taskmanager.service;

import com.todo.taskmanager.dto.TaskMapper;
import com.todo.taskmanager.dto.TaskRequest;
import com.todo.taskmanager.dto.TaskResponse;
import com.todo.taskmanager.exception.ResourceNotFoundException;
import com.todo.taskmanager.model.Task;
import com.todo.taskmanager.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class TaskServiceImpl implements TaskService {

    private final TaskRepository taskRepository;
    private final TaskMapper taskMapper;

    private String getAuthenticatedUsername() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }

    @Override
    @Transactional(readOnly = true)
    public List<TaskResponse> getAllTasks(Boolean completed, String priority, String search) {
        String username = getAuthenticatedUsername();
        List<Task> tasks = taskRepository.findByUsername(username);
        
        return tasks.stream()
                .filter(task -> completed == null || task.isCompleted() == completed)
                .filter(task -> priority == null || priority.isBlank() || 
                        task.getPriority().name().equalsIgnoreCase(priority.trim()))
                .filter(task -> search == null || search.isBlank() || 
                        (task.getTitle() != null && task.getTitle().toLowerCase().contains(search.toLowerCase().trim())) ||
                        (task.getDescription() != null && task.getDescription().toLowerCase().contains(search.toLowerCase().trim())))
                .sorted((t1, t2) -> {
                    if (t1.isCompleted() != t2.isCompleted()) {
                        return Boolean.compare(t1.isCompleted(), t2.isCompleted());
                    }
                    if (t1.getPriority() != t2.getPriority()) {
                        return t2.getPriority().compareTo(t1.getPriority()); // reverse Enum ordering (HIGH, MEDIUM, LOW)
                    }
                    if (t1.getDueDate() != null && t2.getDueDate() != null) {
                        return t1.getDueDate().compareTo(t2.getDueDate());
                    }
                    return t2.getCreatedAt().compareTo(t1.getCreatedAt());
                })
                .map(taskMapper::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public TaskResponse getTaskById(Long id) {
        String username = getAuthenticatedUsername();
        Task task = taskRepository.findByIdAndUsername(id, username)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with id: " + id));
        return taskMapper.toResponse(task);
    }

    @Override
    public TaskResponse createTask(TaskRequest request) {
        String username = getAuthenticatedUsername();
        Task task = taskMapper.toEntity(request);
        task.setUsername(username); // Bind task to user
        Task savedTask = taskRepository.save(task);
        return taskMapper.toResponse(savedTask);
    }

    @Override
    public TaskResponse updateTask(Long id, TaskRequest request) {
        String username = getAuthenticatedUsername();
        Task task = taskRepository.findByIdAndUsername(id, username)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with id: " + id));
        
        taskMapper.updateEntity(request, task);
        Task updatedTask = taskRepository.save(task);
        return taskMapper.toResponse(updatedTask);
    }

    @Override
    public TaskResponse toggleTaskCompletion(Long id) {
        String username = getAuthenticatedUsername();
        Task task = taskRepository.findByIdAndUsername(id, username)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with id: " + id));
        
        task.setCompleted(!task.isCompleted());
        Task updatedTask = taskRepository.save(task);
        return taskMapper.toResponse(updatedTask);
    }

    @Override
    public void deleteTask(Long id) {
        String username = getAuthenticatedUsername();
        Task task = taskRepository.findByIdAndUsername(id, username)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with id: " + id));
        taskRepository.delete(task);
    }
}
