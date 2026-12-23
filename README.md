<div align="center">

# ☁️ CloudNest on AWS EKS

### From `git push` to a live website on Kubernetes

![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)
![Jenkins](https://img.shields.io/badge/Jenkins-D24939?style=for-the-badge&logo=jenkins&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-326CE5?style=for-the-badge&logo=kubernetes&logoColor=white)
![AWS EKS](https://img.shields.io/badge/AWS_EKS-FF9900?style=for-the-badge)
![Apache](https://img.shields.io/badge/Apache-D22128?style=for-the-badge&logo=apache&logoColor=white)

[Architecture](#architecture) | [Pipeline](#pipeline) | [Kubernetes](#kubernetes) | [Problems I fixed](#problems-i-fixed) | [Clean up](#clean-up)

<img src="images/pipeline.svg" width="100%" alt="Animated diagram: code goes from the developer to GitHub, Jenkins, Docker Hub and the EKS cluster, and then visitors open the website">

</div>

> [!NOTE]
> Jenkins builds a Docker image, pushes it to Docker Hub and deploys it to an EKS cluster with **2 worker nodes** and **2 running copies** of the website. CloudNest is a made-up company, so the focus here is the DevOps work.

## Architecture

| Step | What happens | Tool |
| :---: | --- | --- |
| 1️⃣ | The developer pushes the code | **GitHub** |
| 2️⃣ | The code is cloned onto the Jenkins server | **Jenkins** |
| 3️⃣ | The website and Apache are packed into an image | **Docker** |
| 4️⃣ | The image is pushed with two tags: build number and `latest` | **Docker Hub** |
| 5️⃣ | Jenkins logs in to AWS and deploys to the cluster | **kubectl** |
| 6️⃣ | The worker nodes pull the image and run 2 pods | **AWS EKS** |
| 7️⃣ | Visitors open the website through a public address | **AWS load balancer** |

The Jenkins server is also where I run `kubectl`. AWS runs the EKS control plane itself.

## Pipeline

| Stage | Result |
| --- | --- |
| 📥 Clone Code | Gets the code from GitHub |
| 🐳 Build Docker Image | Builds and tags the image |
| 📤 Push to DockerHub | Logs in and pushes both tags |
| 🔑 Configure AWS & EKS | Checks the AWS login and connects to the cluster |
| 🚀 Deploy to EKS | Updates the website on the cluster |

### 🔐 Credentials

No password or key is written in the code. I installed the credentials plugins in Jenkins and stored these there:

- **Docker Hub** username and password, for pushing the image
- **AWS** access key and secret key, for connecting to the EKS cluster

The pipeline reads them with `withCredentials`, and Jenkins hides their values in the build log.

<details>
<summary><b>🐳 See the Dockerfile</b></summary>

```dockerfile
FROM ubuntu
RUN apt-get update -y
RUN apt-get install -y apache2
COPY . /var/www/html
CMD ["/usr/sbin/apache2ctl", "-D", "FOREGROUND"]
```

It installs Apache on Ubuntu, copies the website in, and keeps Apache in the foreground so the container stays alive.

</details>

## Kubernetes

| File | What it does |
| --- | --- |
| ♻️ **Deployment** | Keeps 2 copies of the website running. If a pod stops, a new one starts. |
| 🌐 **Service** | Creates the load balancer and sends visitors to pods labelled `batch: aws`. |

<details>
<summary><b>✅ See the commands to check the deployment</b></summary>

```bash
kubectl get nodes                   # both worker nodes should be Ready
kubectl get pods                    # both pods should be Running
kubectl get svc waso-service        # EXTERNAL-IP is the website address
kubectl describe svc waso-service   # Endpoints should list two pod IPs
```

</details>

> [!TIP]
> To see a new version go live, change the number in `js/version.js`, push the code and run the pipeline. The footer of every page shows the new version.

## Problems I fixed

### 🔴 Jenkins could not connect to the cluster

| | |
| --- | --- |
| **Error** | `Permission denied: '/var/lib/jenkins/.kube/config'` |
| **Cause** | The file belonged to `root`, but the pipeline runs as the `jenkins` user |
| **Fix** | `chown -R jenkins:jenkins /var/lib/jenkins/.kube` |

### 🔴 Pods were running, but the website was empty

| | |
| --- | --- |
| **Error** | `ERR_EMPTY_RESPONSE` in the browser |
| **How I found it** | `kubectl describe svc` showed no endpoints |
| **Cause** | The service looked for `app=waso-app`, but the pods had `batch=aws` |
| **Fix** | Changed the service selector to `batch: aws`, and both pod IPs appeared |

## Clean up

> [!WARNING]
> EKS, the worker nodes and the load balancer cost money every hour.

Delete the service first, so that AWS removes the load balancer. Then delete the worker nodes and the cluster.

```bash
kubectl delete svc waso-service
kubectl delete deployment deployment1
```

---

<div align="center">

**Built by Krunal Prajapati** | [GitHub](https://github.com/kruna1111)

</div>
