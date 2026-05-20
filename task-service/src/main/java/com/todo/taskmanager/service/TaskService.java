package com.todo.taskmanager.service;

import com.todo.taskmanager.dto.TaskRequest;
import com.todo.taskmanager.dto.TaskResponse;
import java.util.List;

public interface TaskService {
    List<TaskResponse> getAllTasks(Boolean completed, String priority, String search);
    TaskResponse getTaskById(Long id);
    TaskResponse createTask(TaskRequest request);
    TaskResponse updateTask(Long id, TaskRequest request);
    TaskResponse toggleTaskCompletion(Long id);
    void deleteTask(Long id);
}
